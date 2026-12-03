// Studio JRPG Audio Engine for Pentavow (Tessera_legacy)
// Features:
// 1. Procedural 8-bit/16-bit Pokémon-style Chiptune BGM Engine with dedicated tracks for every realm, haven, and combat.
// 2. High-fidelity Fire Emblem Heroes (FEH) studio sample loader with automatic fallback synthesis.
// 3. Tamed, soft-filtered SFX bus with master dynamics compressor to eliminate harsh noise and loud distortion.
// 4. Independent Master, SFX, and BGM volume controls with localStorage persistence and cross-fading.

import { ElementType } from '../types/game';
import { getBattlegroundById } from '../data/battlegrounds';
import { getRealmById } from '../data/realms';
import { isEcoModeActive } from './performanceMode';

// MIDI note to frequency converter helper
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function n(note: string, octave: number): number {
  const semitone = NOTE_NAMES.indexOf(note);
  if (semitone === -1) return 440;
  const midi = 12 + octave * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackTimbreProfile {
  leadWave: OscillatorType;
  harmonyWave: OscillatorType;
  bassWave: OscillatorType;
  filterHz: number;
  leadVol?: number;
  ambientKind?: 'wind' | 'water' | 'frost' | 'ember' | 'chime' | 'void';
}

interface ChiptuneTrackDef {
  bpm: number;
  lead: (number | null)[]; // array of 16th-note frequencies (null = rest)
  harmony?: (number | null)[];
  bass: (number | null)[];
  drums?: boolean;
  timbre: TrackTimbreProfile;
}

export type BgmTrackKey =
  | 'haven'
  | 'meadow'
  | 'forest'
  | 'volcano'
  | 'water'
  | 'frost'
  | 'peaks'
  | 'desert'
  | 'sacred'
  | 'fortress'
  | 'farplane'
  | 'battle'
  | 'boss';

class SoundManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  // Master Gain & Bus Structure
  private masterGainNode: GainNode | null = null;
  private sfxGainNode: GainNode | null = null;
  private bgmGainNode: GainNode | null = null;
  private bgmFilterNode: BiquadFilterNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;

  // Volumes (0.0 to 1.0)
  private masterVol: number = 0.8;
  private sfxVol: number = 0.55; // Calibrated for pleasant, non-noisy punch
  private bgmVol: number = 0.65;

  // BGM Player State
  private currentTrackKey: BgmTrackKey | null = null;
  private isBgmPlaying: boolean = false;
  private bgmTimer: number | null = null;
  private bgmStep: number = 0;
  private bgmActiveNodes: Array<{ osc?: OscillatorNode; gain?: GainNode; source?: AudioBufferSourceNode }> = [];

  // Studio sample buffer cache
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private pendingFetches: Map<string, Promise<AudioBuffer | null>> = new Map();
  private hasPreloadedCore: boolean = false;

  // Track Definitions (Authentic Pokémon Red/Gold/Emerald inspired melodies)
  private tracks: Record<BgmTrackKey, ChiptuneTrackDef>;

  constructor() {
    // Check saved audio preferences
    const savedMute = localStorage.getItem('pentavow_muted') || localStorage.getItem('tessera_muted');
    this.isMuted = savedMute === 'true';

    try {
      const savedMaster = localStorage.getItem('pentavow_master_vol');
      if (savedMaster) this.masterVol = Number(savedMaster) / 100;
      const savedSfx = localStorage.getItem('pentavow_sfx_vol');
      if (savedSfx) this.sfxVol = (Number(savedSfx) / 100) * 0.65; // Soft-scale SFX
      const savedBgm = localStorage.getItem('pentavow_bgm_vol');
      if (savedBgm) this.bgmVol = Number(savedBgm) / 100;
    } catch {}

    // Initialize the Pokémon Chiptune compositions
    this.tracks = this.buildTracks();

    // Attach first-interaction listener to unlock audio on mobile / strict autoplay browsers
    if (typeof window !== 'undefined') {
      const unlockAudio = () => {
        this.initContext();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        window.removeEventListener('click', unlockAudio);
        window.removeEventListener('keydown', unlockAudio);
        window.removeEventListener('touchstart', unlockAudio);
      };
      window.addEventListener('click', unlockAudio, { passive: true });
      window.addEventListener('keydown', unlockAudio, { passive: true });
      window.addEventListener('touchstart', unlockAudio, { passive: true });
    }
  }

  // =========================================================
  // AUDIO CONTEXT & BUS INITIALIZATION
  // =========================================================
  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Dynamics Compressor (Limiter) on master output to avoid clipping and harsh distortion
        this.compressorNode = this.ctx.createDynamicsCompressor();
        this.compressorNode.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.compressorNode.knee.setValueAtTime(28, this.ctx.currentTime);
        this.compressorNode.ratio.setValueAtTime(8, this.ctx.currentTime);
        this.compressorNode.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressorNode.release.setValueAtTime(0.2, this.ctx.currentTime);
        this.compressorNode.connect(this.ctx.destination);

        // Master Gain
        this.masterGainNode = this.ctx.createGain();
        this.masterGainNode.gain.setValueAtTime(this.isMuted ? 0 : this.masterVol, this.ctx.currentTime);
        this.masterGainNode.connect(this.compressorNode);

        // SFX Gain (tamed & balanced)
        this.sfxGainNode = this.ctx.createGain();
        this.sfxGainNode.gain.setValueAtTime(this.sfxVol, this.ctx.currentTime);
        this.sfxGainNode.connect(this.masterGainNode);

        // BGM Gain & Tone-Shaping Lowpass Bus (calibrated per biome track)
        this.bgmGainNode = this.ctx.createGain();
        this.bgmGainNode.gain.setValueAtTime(this.bgmVol, this.ctx.currentTime);
        this.bgmGainNode.connect(this.masterGainNode);

        this.bgmFilterNode = this.ctx.createBiquadFilter();
        this.bgmFilterNode.type = 'lowpass';
        this.bgmFilterNode.frequency.setValueAtTime(3200, this.ctx.currentTime);
        this.bgmFilterNode.Q.setValueAtTime(0.7, this.ctx.currentTime);
        this.bgmFilterNode.connect(this.bgmGainNode);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.hasPreloadedCore) {
      this.hasPreloadedCore = true;
      this.preloadCoreSounds();
    }
  }

  // Set individual volumes from SettingsModal (0 to 100)
  public setVolumes(master: number, sfx: number, bgm: number) {
    this.masterVol = Math.max(0, Math.min(1, master / 100));
    this.sfxVol = Math.max(0, Math.min(1, (sfx / 100) * 0.65)); // Tamed SFX scaling
    this.bgmVol = Math.max(0, Math.min(1, bgm / 100));

    try {
      localStorage.setItem('pentavow_master_vol', String(master));
      localStorage.setItem('pentavow_sfx_vol', String(sfx));
      localStorage.setItem('pentavow_bgm_vol', String(bgm));
    } catch {}

    if (this.ctx && this.masterGainNode && this.sfxGainNode && this.bgmGainNode) {
      const now = this.ctx.currentTime;
      this.masterGainNode.gain.setValueAtTime(this.isMuted ? 0 : this.masterVol, now);
      this.sfxGainNode.gain.setValueAtTime(this.sfxVol, now);
      this.bgmGainNode.gain.setValueAtTime(this.bgmVol, now);
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    localStorage.setItem('pentavow_muted', String(this.isMuted));
    localStorage.setItem('tessera_muted', String(this.isMuted));

    if (this.ctx && this.masterGainNode) {
      this.masterGainNode.gain.setValueAtTime(this.isMuted ? 0 : this.masterVol, this.ctx.currentTime);
    }
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  // Preload most common combat and UI sounds in background
  public preloadCoreSounds() {
    const coreList = [
      'sys_select1.wav',
      'test_swing1.wav',
      'test_swing2.wav',
      'battle_1.wav',
      'battle_2.wav',
      'btl_blow1.wav',
      'dmg_hundred_1.wav',
      'effect_fire01.wav',
      'effect_ice.wav',
      'effect_elwind.wav',
      'effect_thunder01.wav',
      'effect_light01.wav',
      'effect_cure_fld.wav',
      'effect_shield01.wav',
      'sys_warning.wav',
      'summon_star03.wav',
      'summon_star04.wav',
      'summon_star05.wav',
    ];
    coreList.forEach(name => this.loadSample(name));
  }

  // Load and cache a studio sample (MP3 with WAV fallback)
  public async loadSample(filename: string): Promise<AudioBuffer | null> {
    const resolvedName = filename.endsWith('.wav') ? filename.replace(/\.wav$/i, '.mp3') : filename;
    if (this.bufferCache.has(filename)) return this.bufferCache.get(filename)!;
    if (this.bufferCache.has(resolvedName)) return this.bufferCache.get(resolvedName)!;
    if (this.pendingFetches.has(filename)) return this.pendingFetches.get(filename)!;
    if (this.pendingFetches.has(resolvedName)) return this.pendingFetches.get(resolvedName)!;

    this.initContext();
    if (!this.ctx) return null;

    const promise = (async () => {
      try {
        let response = await fetch(`/sounds/feh/${resolvedName}`);
        if (!response.ok && resolvedName !== filename) {
          response = await fetch(`/sounds/feh/${filename}`);
        }
        if (!response.ok) return null;
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await this.ctx!.decodeAudioData(arrayBuffer);
        this.bufferCache.set(filename, audioBuffer);
        this.bufferCache.set(resolvedName, audioBuffer);
        return audioBuffer;
      } catch {
        return null;
      } finally {
        this.pendingFetches.delete(filename);
        this.pendingFetches.delete(resolvedName);
      }
    })();

    this.pendingFetches.set(resolvedName, promise);
    this.pendingFetches.set(filename, promise);
    return promise;
  }

  // Play studio sample through sfxGainNode with polyphony, soft scaling & pitch jitter
  public async playSample(
    filename: string,
    options: {
      volume?: number;
      pitchJitter?: number;
      playbackRate?: number;
      delayMs?: number;
      fallback?: () => void;
    } = {}
  ): Promise<void> {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGainNode) {
      options.fallback?.();
      return;
    }

    if (options.delayMs && options.delayMs > 0) {
      setTimeout(() => this.playSample(filename, { ...options, delayMs: 0 }), options.delayMs);
      return;
    }

    try {
      let buffer = this.bufferCache.get(filename);
      if (!buffer) {
        buffer = (await this.loadSample(filename)) || undefined;
      }

      if (!buffer) {
        options.fallback?.();
        return;
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      const baseRate = options.playbackRate ?? 1.0;
      const jitter = options.pitchJitter ? (Math.random() - 0.5) * options.pitchJitter : 0;
      source.playbackRate.setValueAtTime(Math.max(0.1, baseRate + jitter), this.ctx.currentTime);

      // Low-pass filter to soften sharp harshness
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(8000, this.ctx.currentTime);

      const gain = this.ctx.createGain();
      const vol = (options.volume ?? 0.22) * 0.75; // Soft-attenuated volume
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGainNode);

      source.start();
    } catch {
      options.fallback?.();
    }
  }

  // =========================================================
  // TAMED SYNTHESIS FALLBACK UTILITIES (LESS NOISY & SMOOTH)
  // =========================================================
  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol: number = 0.12,
    pitchSlideTo?: number,
    applyJitter: boolean = true
  ) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGainNode) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      const jitterFactor = applyJitter ? 1 + (Math.random() - 0.5) * 0.04 : 1.0;
      const effectiveFreq = Math.max(20, freq * jitterFactor);

      osc.type = type;
      osc.frequency.setValueAtTime(effectiveFreq, now);

      if (pitchSlideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(10, pitchSlideTo), now + duration);
      }

      // Smooth envelope with soft 0.015s attack to eliminate harsh clicks
      const safeVol = Math.min(0.25, vol * 0.6);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safeVol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGainNode);

      osc.start(now);
      osc.stop(now + duration);
    } catch {}
  }

  // Tamed white/pink noise for impacts: Low-pass filtered below 1400Hz to avoid ear fatigue
  private playNoise(duration: number, vol: number = 0.08, filterFreq: number = 1200) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx || !this.sfxGainNode) return;

    try {
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * Math.min(0.3, duration));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = buffer;

      // Soft warm low-pass filter
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(1600, filterFreq), now);
      filter.frequency.exponentialRampToValueAtTime(80, now + duration);

      const gain = this.ctx.createGain();
      const safeVol = Math.min(0.12, vol * 0.5);
      gain.gain.setValueAtTime(safeVol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGainNode);

      whiteNoise.start(now);
    } catch {}
  }

  // =========================================================
  // POKÉMON-STYLE PROCEDURAL CHIPTUNE BGM ENGINE
  // =========================================================

  // Build authentic looping Pokémon chiptune melodies for each map
  private buildTracks(): Record<BgmTrackKey, ChiptuneTrackDef> {
    // Frequencies helper
    const Fp2 = n('F#', 2), G2 = n('G', 2), A2 = n('A', 2), B2 = n('B', 2);
    const C3 = n('C', 3), D3 = n('D', 3), E3 = n('E', 3), F3 = n('F', 3), G3 = n('G', 3), A3 = n('A', 3), B3 = n('B', 3);
    const C4 = n('C', 4), D4 = n('D', 4), E4 = n('E', 4), F4 = n('F', 4), G4 = n('G', 4), A4 = n('A', 4), B4 = n('B', 4);
    const C5 = n('C', 5), D5 = n('D', 5), E5 = n('E', 5), F5 = n('F', 5), G5 = n('G', 5), A5 = n('A', 5), B5 = n('B', 5);
    const C6 = n('C', 6), D6 = n('D', 6), E6 = n('E', 6), F6 = n('F', 6);
    const Dp3 = n('D#', 3), Fp3 = n('F#', 3), Gp3 = n('G#', 3), Ap3 = n('A#', 3);
    const Dp4 = n('D#', 4), Fp4 = n('F#', 4), Gp4 = n('G#', 4), Ap4 = n('A#', 4);
    const Dp5 = n('D#', 5), Fp5 = n('F#', 5), Gp5 = n('G#', 5), Ap5 = n('A#', 5);
    const Dp6 = n('D#', 6);

    return {
      // 1. HAVEN (Pallet Town / Littleroot style: Warm, peaceful, comforting)
      haven: {
        bpm: 104,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 2200, leadVol: 0.085 },
        lead: [
          E5, null, G5, null, C6, null, B5, null, A5, null, G5, null, E5, null, D5, null,
          C5, null, E5, null, G5, null, A5, null, G5, null, E5, null, D5, null, null, null,
          E5, null, G5, null, C6, null, D5, null, E5, null, F5, null, G5, null, E5, null,
          D5, null, C5, null, D5, null, E5, null, C5, null, null, null, null, null, null, null,
        ],
        harmony: [
          C4, E4, G4, E4, C4, E4, G4, E4, F4, A4, C5, A4, C4, E4, G4, E4,
          A3, C4, E4, C4, F4, A4, C5, A4, G3, B3, D4, B3, G3, B3, D4, B3,
          C4, E4, G4, E4, E4, G4, B4, G4, F4, A4, C5, A4, C4, E4, G4, E4,
          F4, A4, C5, A4, G3, B3, D4, B3, C4, E4, G4, E4, C4, null, null, null,
        ],
        bass: [
          C3, null, G3, null, C3, null, G3, null, F3, null, C3, null, C3, null, G3, null,
          A3, null, E3, null, F3, null, C3, null, G3, null, D3, null, G3, null, null, null,
          C3, null, G3, null, E3, null, B3, null, F3, null, C3, null, C3, null, G3, null,
          F3, null, C3, null, G3, null, D3, null, C3, null, G3, null, C3, null, null, null,
        ],
      },

      // 2. MEADOW / Plains (Route 1 / Whispering Glade: Bouncy, cheerful adventure)
      meadow: {
        bpm: 120,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 3200, ambientKind: 'wind' },
        lead: [
          F5, null, A5, null, C6, null, A5, null, G5, null, F5, null, E5, null, G5, null,
          D5, null, F5, null, A5, null, F5, null, E5, null, D5, null, C5, null, E5, null,
          F5, null, F5, null, G5, null, A5, null, B4, null, C5, null, D5, null, E5, null,
          F5, null, A5, null, G5, null, E5, null, F5, null, null, null, null, null, null, null,
        ],
        harmony: [
          A4, C5, F5, C5, A4, C5, F5, C5, C5, E5, G5, E5, C5, E5, G5, E5,
          B4, D5, F5, D5, B4, D5, F5, D5, G4, C5, E5, C5, G4, C5, E5, C5,
          A4, C5, F5, C5, C5, E5, G5, E5, D5, F5, A5, F5, C5, E5, G5, E5,
          A4, C5, F5, C5, C5, E5, G5, E5, A4, C5, F5, C5, A4, null, null, null,
        ],
        bass: [
          F3, null, C3, null, F3, null, C3, null, C3, null, G3, null, C3, null, G3, null,
          D3, null, A3, null, D3, null, A3, null, C3, null, G3, null, C3, null, G3, null,
          F3, null, C3, null, C3, null, G3, null, D3, null, A3, null, C3, null, G3, null,
          F3, null, C3, null, C3, null, G3, null, F3, null, C3, null, F3, null, null, null,
        ],
      },

      // 3. FOREST / Mystic Woods (Eterna Forest style: Dorian flute woodwind, dappled sunlight)
      forest: {
        bpm: 110,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2400, leadVol: 0.095, ambientKind: 'chime' },
        lead: [
          E5, null, G5, null, B5, null, A5, null, G5, null, Fp5, null, E5, null, D5, null,
          E5, null, G5, null, A5, null, B5, null, D6, null, C6, null, B5, null, null, null,
          A5, null, G5, null, Fp5, null, G5, null, E5, null, D5, null, B4, null, D5, null,
          E5, null, Fp5, null, G5, null, Fp5, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, B4, G4, B4, E4, B4, G4, B4, D4, A4, Fp4, A4, D4, A4, Fp4, A4,
          C4, G4, E4, G4, A3, E4, C4, E4, B3, Fp4, D4, Fp4, G4, D5, B4, D5,
          A4, E5, C5, E5, D4, A4, Fp4, A4, E4, B4, G4, B4, B3, Fp4, D4, Fp4,
          C4, G4, E4, G4, D4, A4, Fp4, A4, E4, B4, G4, B4, E4, null, null, null,
        ],
        bass: [
          E3, null, null, null, B2, null, null, null, D3, null, null, null, A2, null, null, null,
          C3, null, null, null, A2, null, null, null, B2, null, null, null, G2, null, null, null,
          A2, null, null, null, D3, null, null, null, E3, null, null, null, B2, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, B2, null, E3, null, null, null,
        ],
      },

      // 4. VOLCANO / Infernal Caldera (Cinnabar / Mt. Chimney style: Driving, energetic minor key)
      volcano: {
        bpm: 132,
        drums: true,
        timbre: { leadWave: 'sawtooth', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2300, leadVol: 0.065, ambientKind: 'ember' },
        lead: [
          D5, null, D5, null, F5, null, G5, null, Gp5, null, G5, null, F5, null, D5, null,
          C5, null, D5, null, F5, null, D5, null, C5, null, D5, null, F5, null, G5, null,
          A5, null, A5, null, C6, null, A5, null, G5, null, F5, null, D5, null, F5, null,
          G5, null, F5, null, D5, null, C5, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          F4, A4, D5, A4, F4, A4, D5, A4, G4, Ap4, D5, Ap4, F4, A4, D5, A4,
          E4, G4, C5, G4, F4, A4, D5, A4, E4, G4, C5, G4, F4, A4, D5, A4,
          F4, A4, D5, A4, A4, C5, E5, C5, G4, Ap4, D5, Ap4, F4, A4, D5, A4,
          G4, Ap4, D5, Ap4, E4, G4, C5, G4, F4, A4, D5, A4, F4, null, null, null,
        ],
        bass: [
          D3, D3, A3, D3, D3, D3, A3, D3, G3, G3, D3, G3, D3, D3, A3, D3,
          C3, C3, G3, C3, D3, D3, A3, D3, C3, C3, G3, C3, D3, D3, A3, D3,
          D3, D3, A3, D3, A3, A3, E3, A3, G3, G3, D3, G3, D3, D3, A3, D3,
          G3, G3, D3, G3, C3, C3, G3, C3, D3, D3, A3, D3, D3, null, null, null,
        ],
      },

      // 5. WATER / Sunken Abyss (Cerulean / Lake Dorr style: Tranquil, serene, flowing)
      water: {
        bpm: 100,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 1850, leadVol: 0.095, ambientKind: 'water' },
        lead: [
          A4, null, C5, null, E5, null, G5, null, F5, null, E5, null, D5, null, C5, null,
          D5, null, F5, null, A5, null, G5, null, E5, null, D5, null, C5, null, null, null,
          A4, null, C5, null, D5, null, E5, null, G5, null, A5, null, G5, null, E5, null,
          D5, null, C5, null, D5, null, E5, null, A4, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, A4, C5, A4, E4, A4, C5, A4, D4, F4, A4, F4, C4, E4, G4, E4,
          D4, F4, A4, F4, D4, F4, A4, F4, C4, E4, G4, E4, C4, E4, G4, E4,
          E4, A4, C5, A4, G4, B4, D5, B4, C4, E4, G4, E4, C4, E4, G4, E4,
          D4, F4, A4, F4, E4, G4, B4, G4, E4, A4, C5, A4, E4, null, null, null,
        ],
        bass: [
          A2, null, E3, null, A2, null, E3, null, D3, null, A2, null, C3, null, G2, null,
          D3, null, A2, null, D3, null, A2, null, C3, null, G2, null, C3, null, G2, null,
          A2, null, E3, null, G2, null, D3, null, C3, null, G2, null, C3, null, G2, null,
          D3, null, A2, null, E3, null, B2, null, A2, null, E3, null, A2, null, null, null,
        ],
      },

      // 6. FROST / Snow & Ice (Snowpoint / Mt. Freeze style: Crystalline high-chime shimmer)
      frost: {
        bpm: 112,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'triangle', bassWave: 'sine', filterHz: 4600, leadVol: 0.09, ambientKind: 'frost' },
        lead: [
          C6, null, B5, null, G5, null, E5, null, A5, null, G5, null, E5, null, D5, null,
          F5, null, A5, null, C6, null, B5, null, G5, null, E5, null, D5, null, null, null,
          E5, null, G5, null, C6, null, D6, null, B5, null, G5, null, A5, null, F5, null,
          G5, null, E5, null, D5, null, B4, null, C5, null, null, null, null, null, null, null,
        ],
        harmony: [
          C5, E5, G5, E5, B4, D5, G5, D5, A4, C5, E5, C5, G4, B4, D5, B4,
          F4, A4, C5, A4, D4, F4, A4, F4, G4, B4, D5, B4, G4, B4, D5, B4,
          E4, G4, C5, G4, G4, B4, D5, B4, G4, B4, D5, B4, F4, A4, C5, A4,
          E4, G4, C5, G4, G4, B4, D5, B4, C5, E5, G5, E5, C5, null, null, null,
        ],
        bass: [
          C3, null, G3, null, B2, null, G3, null, A2, null, E3, null, G2, null, D3, null,
          F3, null, C3, null, D3, null, A2, null, G2, null, D3, null, G2, null, null, null,
          C3, null, G3, null, B2, null, G3, null, G2, null, D3, null, F3, null, C3, null,
          C3, null, G3, null, G2, null, D3, null, C3, null, G3, null, C3, null, null, null,
        ],
      },

      // 7. PEAKS / Galebreak Crags (Mt. Coronet / Sky Pillar style: Heroic, sweeping winds)
      peaks: {
        bpm: 126,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 3400, ambientKind: 'wind' },
        lead: [
          G5, null, B5, null, D6, null, C6, null, B5, null, A5, null, G5, null, Fp5, null,
          E5, null, G5, null, B5, null, A5, null, Fp5, null, D5, null, E5, null, null, null,
          G5, null, G5, null, A5, null, B5, null, C6, null, B5, null, A5, null, G5, null,
          A5, null, B5, null, D6, null, B5, null, G5, null, null, null, null, null, null, null,
        ],
        harmony: [
          B4, D5, G5, D5, B4, D5, G5, D5, A4, C5, E5, C5, D5, Fp5, A5, Fp5,
          G4, B4, E5, B4, G4, B4, E5, B4, D4, Fp4, A4, Fp4, G4, B4, E5, B4,
          B4, D5, G5, D5, C5, E5, G5, E5, A4, C5, E5, C5, B4, D5, G5, D5,
          C5, E5, A5, E5, D5, Fp5, A5, Fp5, B4, D5, G5, D5, B4, null, null, null,
        ],
        bass: [
          G3, null, D3, null, G3, null, D3, null, A3, null, E3, null, D3, null, A3, null,
          E3, null, B3, null, E3, null, B3, null, D3, null, A3, null, E3, null, B3, null,
          G3, null, D3, null, C3, null, G3, null, A3, null, E3, null, G3, null, D3, null,
          C3, null, G3, null, D3, null, A3, null, G3, null, D3, null, G3, null, null, null,
        ],
      },

      // 8. DESERT / Golden Mirage Sands (Route 111 Desert style: Exotic, harmonic minor)
      desert: {
        bpm: 116,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2500, ambientKind: 'wind' },
        lead: [
          D5, null, Dp5, null, Fp5, null, G5, null, Fp5, null, Dp5, null, D5, null, C5, null,
          D5, null, Fp5, null, A5, null, G5, null, Fp5, null, Dp5, null, D5, null, null, null,
          Dp5, null, Dp5, null, Fp5, null, Dp5, null, D5, null, C5, null, Ap4, null, C5, null,
          D5, null, Dp5, null, C5, null, Ap4, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          Fp4, A4, D5, A4, G4, Ap4, Dp5, Ap4, Fp4, A4, D5, A4, Dp4, Fp4, C5, Fp4,
          Fp4, A4, D5, A4, Fp4, A4, D5, A4, G4, Ap4, Dp5, Ap4, Fp4, A4, D5, A4,
          G4, Ap4, Dp5, Ap4, G4, Ap4, Dp5, Ap4, Fp4, A4, D5, A4, Dp4, Fp4, C5, Fp4,
          Fp4, A4, D5, A4, Dp4, Fp4, C5, Fp4, Fp4, A4, D5, A4, Fp4, null, null, null,
        ],
        bass: [
          D3, null, D3, null, Dp3, null, Dp3, null, D3, null, D3, null, C3, null, C3, null,
          D3, null, D3, null, D3, null, D3, null, Dp3, null, Dp3, null, D3, null, D3, null,
          Dp3, null, Dp3, null, Dp3, null, Dp3, null, D3, null, D3, null, C3, null, C3, null,
          D3, null, D3, null, C3, null, C3, null, D3, null, D3, null, D3, null, null, null,
        ],
      },

      // 9. SACRED / Shinto Shrine & Sanctum (Bell Chime Kyoto Pentatonic: Serene temple motif)
      sacred: {
        bpm: 102,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 3800, leadVol: 0.095, ambientKind: 'chime' },
        lead: [
          D5, null, F5, null, G5, null, A5, null, C6, null, A5, null, G5, null, F5, null,
          D5, null, G5, null, A5, null, C6, null, D6, null, C6, null, A5, null, null, null,
          G5, null, A5, null, C6, null, A5, null, G5, null, F5, null, D5, null, C5, null,
          D5, null, F5, null, G5, null, F5, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          D4, A4, F4, A4, C4, G4, E4, G4, F4, C5, A4, C5, C4, G4, E4, G4,
          D4, A4, F4, A4, G4, D5, B4, D5, A4, E5, C5, E5, A4, E5, C5, E5,
          G4, D5, B4, D5, F4, C5, A4, C5, C4, G4, E4, G4, D4, A4, F4, A4,
          G4, D5, B4, D5, C4, G4, E4, G4, D4, A4, F4, A4, D4, null, null, null,
        ],
        bass: [
          D3, null, null, null, C3, null, null, null, F3, null, null, null, C3, null, null, null,
          D3, null, null, null, G3, null, null, null, A3, null, null, null, A2, null, null, null,
          G2, null, null, null, F3, null, null, null, C3, null, null, null, D3, null, null, null,
          G2, null, null, null, C3, null, null, null, D3, null, A2, null, D3, null, null, null,
        ],
      },

      // 10. FORTRESS / Imperial Citadel & Magitek Bastion (Martial brass march)
      fortress: {
        bpm: 128,
        drums: true,
        timbre: { leadWave: 'sawtooth', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2600, leadVol: 0.068 },
        lead: [
          E5, null, E5, E5, G5, null, Fp5, null, E5, null, B4, null, E5, null, Fp5, null,
          G5, null, G5, G5, B5, null, A5, null, Fp5, null, D5, null, B4, null, null, null,
          C6, null, B5, null, A5, null, G5, null, Fp5, null, G5, null, A5, null, B5, null,
          G5, null, Fp5, null, E5, null, D5, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, G4, B4, G4, E4, G4, B4, G4, C4, E4, G4, E4, D4, Fp4, A4, Fp4,
          E4, G4, B4, G4, G4, B4, D5, B4, D4, Fp4, A4, Fp4, B3, D4, Fp4, D4,
          A4, C5, E5, C5, G4, B4, D5, B4, D4, Fp4, A4, Fp4, G4, B4, D5, B4,
          C4, E4, G4, E4, D4, Fp4, A4, Fp4, E4, G4, B4, G4, E4, null, null, null,
        ],
        bass: [
          E3, E3, B2, E3, E3, E3, B2, E3, C3, C3, G2, C3, D3, D3, A2, D3,
          E3, E3, B2, E3, G3, G3, D3, G3, D3, D3, A2, D3, B2, B2, Fp2, B2,
          A2, A2, E3, A2, G2, G2, D3, G2, D3, D3, A2, D3, G2, G2, D3, G2,
          C3, C3, G2, C3, D3, D3, A2, D3, E3, E3, B2, E3, E3, null, null, null,
        ],
      },

      // 11. FARPLANE / Celestial Nexus (Lavender Town / Spear Pillar style: Ethereal, mysterious)
      farplane: {
        bpm: 108,
        drums: false,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'sine', filterHz: 2400, leadVol: 0.09, ambientKind: 'void' },
        lead: [
          B5, null, G5, null, Fp5, null, D5, null, E5, null, G5, null, B5, null, D6, null,
          C6, null, B5, null, A5, null, G5, null, Fp5, null, D5, null, E5, null, null, null,
          G5, null, B5, null, E6, null, D6, null, B5, null, G5, null, A5, null, B5, null,
          G5, null, E5, null, D5, null, Fp5, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, G4, B4, G4, D4, Fp4, A4, Fp4, E4, G4, B4, G4, E4, G4, B4, G4,
          A4, C5, E5, C5, G4, B4, D5, B4, D4, Fp4, A4, Fp4, E4, G4, B4, G4,
          E4, G4, B4, G4, G4, B4, D5, B4, E4, G4, B4, G4, D4, Fp4, A4, Fp4,
          C4, E4, G4, E4, D4, Fp4, A4, Fp4, E4, G4, B4, G4, E4, null, null, null,
        ],
        bass: [
          E3, null, B2, null, D3, null, A2, null, E3, null, B2, null, E3, null, B2, null,
          A2, null, E3, null, G2, null, D3, null, D3, null, A2, null, E3, null, B2, null,
          E3, null, B2, null, G2, null, D3, null, E3, null, B2, null, D3, null, A2, null,
          C3, null, G2, null, D3, null, A2, null, E3, null, B2, null, E3, null, null, null,
        ],
      },

      // 12. BATTLE / Wild Monster Battle (Pokémon Wild Battle style: Driving 16th-note bass, bold pulse lead)
      battle: {
        bpm: 144,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 3600 },
        lead: [
          D5, D5, D5, F5, G5, G5, Gp5, A5, F5, F5, G5, F5, D5, null, C5, null,
          D5, D5, F5, G5, A5, A5, C6, D6, C6, A5, G5, F5, G5, A5, F5, D5,
          A5, null, G5, null, F5, null, D5, null, F5, G5, A5, G5, F5, D5, C5, null,
          D5, F5, G5, A5, C6, A5, G5, F5, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          F4, A4, D5, A4, G4, Ap4, D5, Ap4, F4, A4, D5, A4, E4, G4, C5, G4,
          F4, A4, D5, A4, A4, C5, E5, C5, F4, A4, D5, A4, G4, Ap4, D5, Ap4,
          A4, C5, F5, C5, G4, B4, E5, B4, F4, A4, D5, A4, E4, G4, C5, G4,
          F4, A4, D5, A4, G4, Ap4, D5, Ap4, F4, A4, D5, A4, F4, null, null, null,
        ],
        bass: [
          D3, D3, D3, D3, G3, G3, G3, G3, F3, F3, F3, F3, C3, C3, C3, C3,
          D3, D3, D3, D3, A3, A3, A3, A3, F3, F3, F3, F3, G3, G3, G3, G3,
          F3, F3, F3, F3, E3, E3, E3, E3, D3, D3, D3, D3, C3, C3, C3, C3,
          D3, D3, D3, D3, G3, G3, G3, G3, D3, D3, D3, D3, D3, null, null, null,
        ],
      },

      // 13. BOSS / World Boss & Dungeon Boss (Pokémon Gym Leader / Champion style: Dramatic, intense showdown)
      boss: {
        bpm: 154,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 3800 },
        lead: [
          D5, F5, A5, D6, C6, Ap5, A5, G5, F5, G5, A5, F5, E5, F5, G5, E5,
          D5, F5, A5, D6, F6, E6, D6, C6, D6, A5, F5, G5, A5, null, null, null,
          A5, Ap5, C6, D6, Dp6, D6, C6, Ap5, A5, G5, F5, E5, D5, E5, F5, G5,
          A5, D6, F6, E6, D6, C6, Ap5, A5, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          D4, F4, A4, F4, G4, Ap4, D5, Ap4, D4, F4, A4, F4, C4, E4, G4, E4,
          D4, F4, A4, F4, A4, C5, E5, C5, D4, F4, A4, F4, A4, C5, E5, C5,
          F4, A4, C5, A4, G4, Ap4, D5, Ap4, D4, F4, A4, F4, C4, E4, G4, E4,
          F4, A4, D5, A4, G4, Ap4, D5, Ap4, D4, F4, A4, F4, D4, null, null, null,
        ],
        bass: [
          D3, D3, D3, D3, G3, G3, G3, G3, D3, D3, D3, D3, C3, C3, C3, C3,
          D3, D3, D3, D3, A3, A3, A3, A3, D3, D3, D3, D3, A3, A3, A3, A3,
          F3, F3, F3, F3, G3, G3, G3, G3, D3, D3, D3, D3, C3, C3, C3, C3,
          D3, D3, D3, D3, G3, G3, G3, G3, D3, D3, D3, D3, D3, null, null, null,
        ],
      },
    };
  }

  // Resolve current realm/battleground metadata to a dedicated BGM theme
  public getTrackForRealm(realmId: string, inHaven: boolean = false): BgmTrackKey {
    if (inHaven) return 'haven';
    const bg = getBattlegroundById(realmId);
    const realm = getRealmById(realmId);
    const ts = bg?.tilesetId || '';

    // 1. Frost / Glacial weather & tilesets
    if (
      bg?.weatherEffect === 'SNOW' ||
      bg?.weatherEffect === 'BLIZZARD' ||
      bg?.weatherEffect === 'HAIL' ||
      bg?.propTheme === 'GLACIAL_ICE' ||
      ts.includes('ice') ||
      ts.includes('freeze') ||
      ts.includes('frost') ||
      ts.includes('snow')
    ) {
      return 'frost';
    }

    // 2. Volcanic / Magma
    if (
      bg?.category === 'VOLCANO' ||
      realm?.mapSvgTheme === 'VOLCANO' ||
      bg?.weatherEffect === 'EMBERS' ||
      bg?.propTheme === 'VOLCANIC_EMBER' ||
      ts.includes('magma') ||
      ts === 'mt-blaze' ||
      ts === 'meteor-cave'
    ) {
      return 'volcano';
    }

    // 3. Sacred / Shrines / Lotus Temples
    if (
      bg?.category === 'SACRED' ||
      bg?.propTheme === 'BAMBOO_SHRINE' ||
      bg?.propTheme === 'AUTUMN_FESTIVAL'
    ) {
      return 'sacred';
    }

    // 4. Fortress / Bastions / Citadels / Cyber Cities
    if (
      bg?.category === 'FORTRESS' ||
      bg?.propTheme === 'CASTLE_TORCH' ||
      bg?.propTheme === 'CYBER_CITY'
    ) {
      return 'fortress';
    }

    // 5. Mystic Forest / Fairy Woods
    if (bg?.category === 'FOREST' || bg?.propTheme === 'FAIRY_GLOW') {
      return 'forest';
    }

    // 6. Cosmic / Farplane Void
    if (
      bg?.category === 'COSMIC' ||
      realm?.mapSvgTheme === 'FARPLANE' ||
      bg?.weatherEffect === 'VOID_STARS' ||
      bg?.propTheme === 'VOID_CRYSTAL'
    ) {
      return 'farplane';
    }

    // 7. Water / Lake / Sunken / Coastal
    if (bg?.category === 'WATER' || realm?.mapSvgTheme === 'ABYSS') {
      return 'water';
    }

    // 8. Desert / Mirage / Ruins / Thunder Sands
    if (bg?.category === 'DESERT' || realm?.mapSvgTheme === 'DESERT' || bg?.weatherEffect === 'SANDSTORM') {
      return 'desert';
    }

    // 9. Mountain / Peaks / Cliffs
    if (bg?.category === 'MOUNTAIN' || realm?.mapSvgTheme === 'PEAKS') {
      return 'peaks';
    }

    // Fallback string matching for custom realm IDs
    const clean = String(realmId).toLowerCase();
    if (clean.includes('infernal') || clean.includes('caldera') || clean.includes('volcano')) return 'volcano';
    if (clean.includes('sunken') || clean.includes('lake') || clean.includes('abyss') || clean.includes('water')) return 'water';
    if (clean.includes('crags') || clean.includes('peak')) return 'peaks';
    if (clean.includes('sands') || clean.includes('desert')) return 'desert';
    if (clean.includes('farplane') || clean.includes('celestial')) return 'farplane';
    return 'meadow';
  }

  // Play realm BGM (with safe debounce and smooth crossfade)
  public playRealmBgm(realmId: string, inHaven: boolean = false) {
    const track = this.getTrackForRealm(realmId, inHaven);
    this.playTrack(track);
  }

  // Play combat BGM (standard wild encounter vs boss battle)
  public playCombatBgm(isBoss: boolean = false) {
    this.playTrack(isBoss ? 'boss' : 'battle');
  }

  // Main BGM Track Player with dynamic Web Audio 16th-note step sequencer
  public playTrack(trackKey: BgmTrackKey) {
    if (this.currentTrackKey === trackKey && this.isBgmPlaying) {
      return;
    }

    this.initContext();
    this.stopBgm();

    this.currentTrackKey = trackKey;
    this.isBgmPlaying = true;
    this.bgmStep = 0;

    const track = this.tracks[trackKey] || this.tracks.haven;
    const timbre = track.timbre;
    const stepDurationMs = (60 / track.bpm / 4) * 1000; // 16th note in ms

    // Fade-in BGM Gain & apply per-biome frequency filter cleanly
    if (this.ctx && this.bgmGainNode) {
      const now = this.ctx.currentTime;
      this.bgmGainNode.gain.cancelScheduledValues(now);
      this.bgmGainNode.gain.setValueAtTime(0.001, now);
      this.bgmGainNode.gain.linearRampToValueAtTime(this.bgmVol, now + 0.35);
      if (this.bgmFilterNode) {
        this.bgmFilterNode.frequency.cancelScheduledValues(now);
        this.bgmFilterNode.frequency.setValueAtTime(timbre.filterHz, now);
      }
    }

    const totalSteps = track.lead.length;

    this.bgmTimer = window.setInterval(() => {
      if (
        (typeof document !== 'undefined' && document.hidden) ||
        this.isMuted ||
        this.bgmVol <= 0 ||
        this.masterVol <= 0 ||
        !this.isBgmPlaying ||
        !this.ctx ||
        !this.bgmGainNode
      ) {
        return;
      }

      const step = this.bgmStep % totalSteps;
      const stepDurationSec = stepDurationMs / 1000;
      const now = this.ctx.currentTime;
      const eco = isEcoModeActive();

      // 1. LEAD CHANNEL (Biome-shaped waveform + smooth vibrato)
      const leadFreq = track.lead[step];
      if (leadFreq) {
        this.playChiptuneNote(leadFreq, timbre.leadWave, stepDurationSec * 1.6, timbre.leadVol ?? 0.08, now, !eco);
      }

      // 2. HARMONY CHANNEL (Biome-shaped arpeggios)
      if (track.harmony) {
        const harmFreq = track.harmony[step];
        if (harmFreq) {
          this.playChiptuneNote(harmFreq, timbre.harmonyWave, stepDurationSec * 1.2, 0.048, now, false);
        }
      }

      // 3. BASS CHANNEL (Biome-shaped bassline)
      const bassFreq = track.bass[step];
      if (bassFreq) {
        this.playChiptuneNote(bassFreq, timbre.bassWave, stepDurationSec * 1.8, 0.095, now, false);
      }

      // 4. DRUMS CHANNEL (Gentle noise hi-hat on off-beats, soft kick on quarter beats)
      if (track.drums) {
        if (step % 8 === 0 || step % 8 === 4) {
          this.playChiptuneKick(now);
        } else if (step % 4 === 2) {
          this.playChiptuneHat(now);
        }
      }

      // 5. SUBTLE BIOME AMBIENT TEXTURE (Wind, Frost sparkle, Water drip, Ember pop, Shrine chime, Cosmic shimmer — skipped in Eco Mode)
      if (!eco && timbre.ambientKind && step % 16 === 8) {
        this.playAmbientAccent(timbre.ambientKind, now);
      }

      this.bgmStep++;
    }, stepDurationMs);
  }

  // Subtle biome-specific atmospheric accent synchronized to BGM (zero extra timers)
  private playAmbientAccent(kind: NonNullable<TrackTimbreProfile['ambientKind']>, startTime: number) {
    if (!this.ctx || !this.bgmGainNode) return;
    try {
      if (kind === 'frost' || kind === 'chime' || kind === 'void') {
        const notes = kind === 'frost' ? [1567.98, 2093.0, 2637.02] : kind === 'chime' ? [880, 1174.66, 1318.51] : [783.99, 987.77, 1479.98];
        const f = notes[Math.floor(Math.random() * notes.length)];
        this.playChiptuneNote(f, 'sine', 0.42, 0.022, startTime, false);
      } else if (kind === 'water') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const base = 520 + Math.random() * 240;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, startTime);
        osc.frequency.exponentialRampToValueAtTime(base * 1.65, startTime + 0.09);
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(0.022, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);
        osc.connect(gain);
        gain.connect(this.bgmGainNode);
        osc.start(startTime);
        osc.stop(startTime + 0.13);
      } else if (kind === 'wind' || kind === 'ember') {
        const dur = kind === 'ember' ? 0.08 : 0.28;
        const bufferSize = Math.floor(this.ctx.sampleRate * dur);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(kind === 'ember' ? 1650 : 620, startTime);
        filter.Q.setValueAtTime(kind === 'ember' ? 2.8 : 1.6, startTime);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.linearRampToValueAtTime(kind === 'ember' ? 0.018 : 0.014, startTime + dur * 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmGainNode);
        src.start(startTime);
      }
    } catch {}
  }

  // Play a single chiptune voice node
  private playChiptuneNote(
    freq: number,
    type: OscillatorType,
    duration: number,
    vol: number,
    startTime: number,
    withVibrato: boolean = false
  ) {
    if (!this.ctx || !this.bgmGainNode) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      // Add gentle authentic vibrato to sustained lead notes
      if (withVibrato && duration > 0.18) {
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.setValueAtTime(5.5, startTime); // 5.5 Hz vibrato
        lfoGain.gain.setValueAtTime(freq * 0.012, startTime); // subtle 1.2% pitch sway
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(startTime + 0.06);
        lfo.stop(startTime + duration);
      }

      // Game Boy style envelope: snappy attack, sustained body, quick decay
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(vol * 0.4, startTime + duration * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.bgmFilterNode || this.bgmGainNode);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    } catch {}
  }

  // Chiptune 8-bit Kick Drum
  private playChiptuneKick(startTime: number) {
    if (!this.ctx || !this.bgmGainNode) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, startTime);
      osc.frequency.exponentialRampToValueAtTime(35, startTime + 0.09);

      gain.gain.setValueAtTime(0.09, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.09);

      osc.connect(gain);
      gain.connect(this.bgmGainNode);
      osc.start(startTime);
      osc.stop(startTime + 0.1);
    } catch {}
  }

  // Chiptune 8-bit Snare / Closed Hat
  private playChiptuneHat(startTime: number) {
    if (!this.ctx || !this.bgmGainNode) return;
    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, startTime);
      filter.Q.setValueAtTime(1.5, startTime);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.035, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.04);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGainNode);
      noise.start(startTime);
    } catch {}
  }

  // Stop BGM with smooth crossfade
  public stopBgm() {
    this.isBgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && this.bgmGainNode) {
      const now = this.ctx.currentTime;
      this.bgmGainNode.gain.cancelScheduledValues(now);
      this.bgmGainNode.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    }
  }

  // Legacy startBgm compatibility -> plays haven BGM
  public startBgm() {
    this.playRealmBgm('haven', true);
  }

  // =========================================================
  // TACTILE WEB HAPTICS ENGINE
  // =========================================================
  public triggerHaptic(pattern: number | number[] = 15) {
    try {
      if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  // =========================================================
  // CALIBRATED COMBAT ACTIONS & HIT RESPONSES (LESS NOISY)
  // =========================================================

  public playCritPulse() {
    this.playSample('dmg_hundred_1.wav', {
      volume: 0.24,
      pitchJitter: 0.04,
      fallback: () => {
        this.playNoise(0.12, 0.08, 1400);
        this.playTone(120, 'square', 0.15, 0.12, 30);
      }
    });
  }

  // Elemental Spells
  public playFireSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.20;
    const sample = isUlt ? 'effect_volganon.wav' : isCrit ? 'effect_blueflame.wav' : 'effect_fire01.wav';
    this.playSample(sample, {
      volume: vol,
      pitchJitter: 0.06,
      fallback: () => {
        this.playNoise(0.18, 0.09, 1200);
        this.playTone(180, 'sawtooth', 0.18, 0.12, 45);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playWaterSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.20;
    const sample = isUlt ? 'effect_blizzard01.wav' : isCrit ? 'effect_icewall_break01.wav' : 'effect_ice.wav';
    this.playSample(sample, {
      volume: vol,
      pitchJitter: 0.05,
      fallback: () => {
        this.playTone(1320, 'triangle', 0.18, 0.12, 440);
        this.playNoise(0.12, 0.07, 1600);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playWindSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.20;
    const sample = isUlt ? 'effect_excalibur.wav' : isCrit ? 'effect_elwind.wav' : 'effect_wind.wav';
    this.playSample(sample, {
      volume: vol,
      pitchJitter: 0.06,
      fallback: () => {
        this.playNoise(0.14, 0.08, 1500);
        this.playTone(880, 'triangle', 0.15, 0.10, 1760);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playLightSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.20;
    const sample = isUlt ? 'effect_saints.wav' : isCrit ? 'effect_aura.wav' : 'effect_light01.wav';
    this.playSample(sample, {
      volume: vol,
      pitchJitter: 0.04,
      fallback: () => {
        this.playTone(987.77, 'sine', 0.20, 0.12, 1568);
        this.playTone(1318.5, 'triangle', 0.15, 0.09);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playDarkSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.20;
    const sample = isUlt ? 'effect_hell.wav' : isCrit ? 'effect_ruin.wav' : 'effect_darkbreath.wav';
    this.playSample(sample, {
      volume: vol,
      pitchJitter: 0.05,
      fallback: () => {
        this.playTone(95, 'sawtooth', 0.22, 0.14, 45);
        this.playNoise(0.18, 0.08, 800);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playPhysicalSpell(isCrit: boolean = false, isUlt: boolean = false, isSkill: boolean = false) {
    if (this.isMuted) return;
    const vol = isUlt ? 0.28 : isSkill ? 0.24 : 0.18;
    const swingSample = isUlt ? 'battle_6.wav' : isSkill ? 'battle_4.wav' : 'battle_1.wav';
    this.playSample(swingSample, {
      volume: vol,
      pitchJitter: 0.05,
      fallback: () => {
        this.playNoise(0.10, 0.08, 1400);
        this.playTone(180, 'sine', 0.12, 0.12, 45);
      }
    });
    if (isCrit) this.playCritPulse();
  }

  public playElementalSpellAttack(
    element: ElementType | string = 'PHYSICAL',
    isCrit: boolean = false,
    isUlt: boolean = false,
    isSkill: boolean = false
  ) {
    if (this.isMuted) return;
    const elem = String(element).toUpperCase();
    switch (elem) {
      case 'FIRE':
        this.playFireSpell(isCrit, isUlt, isSkill);
        break;
      case 'WATER':
        this.playWaterSpell(isCrit, isUlt, isSkill);
        break;
      case 'WIND':
        this.playWindSpell(isCrit, isUlt, isSkill);
        break;
      case 'LIGHT':
        this.playLightSpell(isCrit, isUlt, isSkill);
        break;
      case 'DARK':
        this.playDarkSpell(isCrit, isUlt, isSkill);
        break;
      case 'THUNDER':
        this.playSample(isUlt ? 'effect_thoron.wav' : 'effect_thunder01.wav', {
          volume: isUlt ? 0.28 : 0.22,
          pitchJitter: 0.05,
          fallback: () => this.playFireSpell(isCrit, isUlt, isSkill)
        });
        if (isCrit) this.playCritPulse();
        break;
      default:
        this.playPhysicalSpell(isCrit, isUlt, isSkill);
    }
  }

  public playElementalSpellCast(element: ElementType | string = 'FIRE') {
    if (this.isMuted) return;
    const elem = String(element).toUpperCase();
    switch (elem) {
      case 'FIRE':
        this.playSample('effect_fire_start_fld.wav', { volume: 0.18, fallback: () => this.playNoise(0.12, 0.07, 1200) });
        break;
      case 'WATER':
        this.playSample('effect_blessing_water.wav', { volume: 0.18, fallback: () => this.playTone(1318.5, 'triangle', 0.15, 0.09, 1760) });
        break;
      case 'WIND':
        this.playSample('effect_wind_start_fld.wav', { volume: 0.18, fallback: () => this.playNoise(0.10, 0.07, 1500) });
        break;
      case 'LIGHT':
        this.playSample('effect_light_start_fld.wav', { volume: 0.18, fallback: () => this.playTone(987.77, 'sine', 0.15, 0.08, 1318.5) });
        break;
      case 'DARK':
        this.playSample('effect_lopu.wav', { volume: 0.18, fallback: () => this.playTone(110, 'sawtooth', 0.18, 0.10, 55) });
        break;
      case 'THUNDER':
        this.playSample('effect_thunder_start_fld.wav', { volume: 0.18, fallback: () => this.playTone(880, 'square', 0.12, 0.09) });
        break;
      default:
        this.playSample('test_swing1.wav', { volume: 0.16, fallback: () => this.playTone(440, 'triangle', 0.12, 0.08, 880) });
    }
  }

  // Combat Actions
  public playSlash(element: string = 'PHYSICAL') {
    if (this.isMuted) return;
    const swings = ['test_swing1.wav', 'test_swing2.wav', 'test_swing3.wav', 'battle_swing_l_1.wav'];
    const chosenSwing = swings[Math.floor(Math.random() * swings.length)];
    this.playSample(chosenSwing, {
      volume: 0.18,
      pitchJitter: 0.08,
      fallback: () => this.playNoise(0.08, 0.07, 1500)
    });
    const elem = String(element).toUpperCase();
    if (elem !== 'PHYSICAL' && elem !== 'NONE') {
      setTimeout(() => this.playElementalSpellAttack(elem, false, false, false), 40);
    }
  }

  public playHeavyBlow(element: string = 'PHYSICAL') {
    if (this.isMuted) return;
    const heavySamples = ['battle_4.wav', 'battle_5.wav', 'btl_blow1.wav', 'btl_blow2.wav'];
    const chosen = heavySamples[Math.floor(Math.random() * heavySamples.length)];
    this.playSample(chosen, {
      volume: 0.22,
      pitchJitter: 0.06,
      fallback: () => {
        this.playNoise(0.14, 0.09, 1000);
        this.playTone(110, 'sine', 0.18, 0.12, 45);
      }
    });
    const elem = String(element).toUpperCase();
    if (elem !== 'PHYSICAL' && elem !== 'NONE') {
      this.playElementalSpellAttack(elem, true, false, false);
    }
  }

  public playArrowVolley() {
    if (this.isMuted) return;
    this.playSample('battle_bow_shot1.wav', {
      volume: 0.20,
      pitchJitter: 0.06,
      fallback: () => this.playTone(950, 'triangle', 0.09, 0.09, 2200)
    });
  }

  public playWeaknessHit() {
    if (this.isMuted) return;
    this.playSample('effect_icewall_break01.wav', {
      volume: 0.22,
      pitchJitter: 0.04,
      fallback: () => {
        this.playTone(1760, 'triangle', 0.12, 0.10, 3200);
        this.playNoise(0.06, 0.06, 1800);
      }
    });
  }

  public playBossRoar() {
    this.triggerHaptic([25, 30, 25]);
    if (this.isMuted) return;
    this.playSample('effect_dragon_change.wav', {
      volume: 0.25,
      fallback: () => {
        this.playSample('effect_roar_fld.wav', {
          volume: 0.22,
          fallback: () => this.playTone(75, 'sawtooth', 0.5, 0.16, 45)
        });
      }
    });
  }

  public playBossBreak() {
    this.triggerHaptic([35, 45, 55]);
    if (this.isMuted) return;
    this.playSample('effect_wall_break01.wav', {
      volume: 0.24,
      pitchJitter: 0.04,
      fallback: () => {
        this.playNoise(0.18, 0.10, 800);
        this.playTone(180, 'sawtooth', 0.25, 0.14, 30);
      }
    });
    this.playSample('btl_dmf2.wav', { volume: 0.20, delayMs: 120 });
  }

  public playComboTick(comboCount: number = 1) {
    if (this.isMuted) return;
    const rate = Math.min(1.3, 1.0 + (comboCount * 0.015));
    const sample = comboCount % 2 === 0 ? 'common_4.wav' : 'common_5.wav';
    this.playSample(sample, {
      volume: 0.14,
      playbackRate: rate,
      fallback: () => this.playTone(660 + Math.min(comboCount * 25, 500), 'triangle', 0.05, 0.06)
    });
  }

  public playDebuff() {
    if (this.isMuted) return;
    this.playSample('effect_orb_debuff.wav', {
      volume: 0.18,
      fallback: () => this.playTone(320, 'sawtooth', 0.18, 0.08, 120)
    });
  }

  public playCrit() {
    this.triggerHaptic(18);
    if (this.isMuted) return;
    const critSample = Math.random() < 0.5 ? 'dmg_hundred_1.wav' : 'dmg_hundred_2.wav';
    this.playSample(critSample, {
      volume: 0.24,
      pitchJitter: 0.05,
      fallback: () => {
        this.playNoise(0.10, 0.10, 1600);
        this.playTone(140, 'square', 0.15, 0.12, 40);
      }
    });
  }

  public playParry() {
    this.triggerHaptic([20, 25, 20]);
    if (this.isMuted) return;
    this.playSample('effect_anticounter.wav', {
      volume: 0.24,
      pitchJitter: 0.04,
      fallback: () => {
        this.playTone(1760, 'triangle', 0.10, 0.12, 2400);
        this.playTone(880, 'sine', 0.15, 0.10);
      }
    });
    this.playSample('effect_shield01.wav', { volume: 0.18, delayMs: 60 });
  }

  public playHeal() {
    if (this.isMuted) return;
    this.playSample('effect_cure_fld.wav', {
      volume: 0.22,
      fallback: () => {
        this.playTone(523.25, 'sine', 0.15, 0.10);
        setTimeout(() => this.playTone(659.25, 'sine', 0.15, 0.10), 70);
      }
    });
    this.playSample('btl_cure1.wav', { volume: 0.18, delayMs: 120 });
  }

  public playShield() {
    if (this.isMuted) return;
    this.playSample('effect_shield01.wav', {
      volume: 0.22,
      fallback: () => this.playTone(220, 'triangle', 0.20, 0.10, 880)
    });
    this.playSample('sys_powerup1.wav', { volume: 0.16, delayMs: 90 });
  }

  public playUltimate(element?: ElementType | string) {
    if (this.isMuted) return;
    this.playSample('summon_impact.wav', {
      volume: 0.26,
      fallback: () => this.playTone(95, 'sawtooth', 0.25, 0.14, 600)
    });

    setTimeout(() => {
      if (element) {
        this.playElementalSpellAttack(element, true, true, false);
      } else {
        this.playSample('battle_7.wav', { volume: 0.24 });
      }
    }, 240);
  }

  public playTelegraphWarning() {
    if (this.isMuted) return;
    this.playSample('sys_warning.wav', {
      volume: 0.20,
      fallback: () => {
        [0, 120, 240].forEach(delay => {
          setTimeout(() => this.playTone(660, 'square', 0.06, 0.08), delay);
        });
      }
    });
  }

  public playVictory() {
    this.triggerHaptic([25, 25, 50]);
    if (this.isMuted) return;
    this.playSample('sys_stageclear1.wav', {
      volume: 0.25,
      fallback: () => {
        const notes = [
          { f: 523.25, d: 0.10 },
          { f: 523.25, d: 0.10 },
          { f: 659.25, d: 0.18 },
          { f: 783.99, d: 0.16 },
          { f: 1046.50, d: 0.35 },
        ];
        let time = 0;
        notes.forEach(n => {
          setTimeout(() => this.playTone(n.f, 'triangle', n.d, 0.12), time);
          time += n.d * 1000 + 25;
        });
      }
    });
  }

  public playDefeat() {
    if (this.isMuted) return;
    this.playSample('btl_dead1.wav', {
      volume: 0.20,
      fallback: () => {
        [440, 415.3, 392, 349.23].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 'sawtooth', 0.25, 0.10, f * 0.85), i * 140);
        });
      }
    });
    this.playSample('sys_powerdown1.wav', { volume: 0.16, delayMs: 300 });
  }

  public playDropIn() {
    if (this.isMuted) return;
    this.playSample('sys_phase_player1.wav', {
      volume: 0.20,
      fallback: () => {
        this.playTone(440, 'triangle', 0.12, 0.10);
        setTimeout(() => this.playTone(554.37, 'triangle', 0.12, 0.10), 100);
        setTimeout(() => this.playTone(659.25, 'triangle', 0.20, 0.12), 200);
      }
    });
  }

  // Gacha Summoning
  public playGachaSpin() {
    if (this.isMuted) return;
    this.playSample('summon_herodic_ring.wav', {
      volume: 0.22,
      fallback: () => {
        for (let i = 0; i < 8; i++) {
          setTimeout(() => this.playTone(350 + i * 80, 'sine', 0.08, 0.08), i * 80);
        }
      }
    });
    this.playSample('summon_orb01.wav', { volume: 0.20, delayMs: 220 });
  }

  public playGachaRarity(rarity: 3 | 4 | 5 = 3) {
    if (this.isMuted) return;
    if (rarity === 5) {
      this.playGachaLegendary();
    } else if (rarity === 4) {
      this.playSample('summon_star04.wav', {
        volume: 0.24,
        fallback: () => this.playLevelUp()
      });
    } else {
      this.playSample('summon_star03.wav', {
        volume: 0.20,
        fallback: () => this.playClick()
      });
    }
  }

  public playGachaLegendary() {
    this.triggerHaptic([40, 50, 80]);
    if (this.isMuted) return;
    this.playSample('summon_impact.wav', { volume: 0.26 });
    this.playSample('summon_star05.wav', {
      volume: 0.28,
      delayMs: 180,
      fallback: () => {
        this.playNoise(0.20, 0.10, 1600);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 'square', 0.18, 0.10), i * 120);
        });
      }
    });
  }

  // UI Sounds
  public playClick() {
    if (this.isMuted) return;
    this.playSample('sys_select1.wav', {
      volume: 0.15,
      pitchJitter: 0.04,
      fallback: () => this.playTone(800, 'triangle', 0.03, 0.05, 400)
    });
  }

  public playLevelUp() {
    if (this.isMuted) return;
    this.playSample('jingle_lvup.wav', {
      volume: 0.25,
      fallback: () => {
        this.playSample('sys_levelup1.wav', {
          volume: 0.22,
          fallback: () => {
            [440, 554.37, 659.25, 880].forEach((f, i) => {
              setTimeout(() => this.playTone(f, 'sine', 0.15, 0.10), i * 70);
            });
          }
        });
      }
    });
  }

  public playFootstep(realmId?: string) {
    if (this.isMuted) return;
    const steps = ['fs_normal_flat_1.wav', 'fs_normal_flat_2.wav', 'fs_normal_flat_3.wav'];
    const chosen = steps[Math.floor(Math.random() * steps.length)];
    const theme = realmId ? this.getTrackForRealm(realmId, false) : 'meadow';
    const rate =
      theme === 'frost' ? 1.26 :
      theme === 'fortress' || theme === 'sacred' || theme === 'peaks' ? 1.12 :
      theme === 'desert' ? 0.84 :
      theme === 'volcano' ? 0.88 :
      theme === 'farplane' ? 1.08 :
      0.95;
    this.playSample(chosen, {
      volume: theme === 'fortress' || theme === 'sacred' ? 0.095 : 0.08,
      playbackRate: rate,
      pitchJitter: 0.08,
    });
  }

  public playWaterFootstep(realmId?: string) {
    if (this.isMuted) return;
    const steps = ['fs_normal_water_1.wav', 'fs_normal_water_2.wav', 'fs_normal_water_3.wav'];
    const chosen = steps[Math.floor(Math.random() * steps.length)];
    const theme = realmId ? this.getTrackForRealm(realmId, false) : 'water';
    this.playSample(chosen, {
      volume: 0.12,
      playbackRate: theme === 'volcano' ? 0.78 : theme === 'frost' ? 1.15 : 1.0,
      pitchJitter: 0.10,
    });
  }

  public playLootGain() {
    if (this.isMuted) return;
    this.playSample('sys_wing_get.wav', {
      volume: 0.18,
      fallback: () => this.playTone(1100, 'sine', 0.10, 0.08, 1500)
    });
  }

  public playQuestOpen() {
    if (this.isMuted) return;
    this.playSample('sys_home_mission.wav', {
      volume: 0.20,
      fallback: () => this.playClick()
    });
  }
}

export const soundManager = new SoundManager();
