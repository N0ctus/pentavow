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
  isCombat?: boolean;
  ambientKind?: 'wind' | 'water' | 'frost' | 'ember' | 'chime' | 'void';
}

interface ChiptuneTrackDef {
  bpm: number;
  lead: (number | null)[]; // 64-step Section A
  leadB: (number | null)[]; // 64-step Section B (contrasting bridge phrase)
  harmony?: (number | null)[];
  harmonyB?: (number | null)[];
  bass: (number | null)[];
  bassB: (number | null)[];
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
  private currentTrackKey: string | null = null;
  private isBgmPlaying: boolean = false;
  private bgmTimer: number | null = null;
  private bgmStep: number = 0;
  private bgmActiveNodes: Array<{ osc?: OscillatorNode; gain?: GainNode; source?: AudioBufferSourceNode }> = [];

  // Studio sample buffer cache (capped to keep decoded AudioBuffers low-RAM)
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private pendingFetches: Map<string, Promise<AudioBuffer | null>> = new Map();
  private hasPreloadedCore: boolean = false;
  private lastCombatSfxAt: number = 0;

  private canPlayCombatSfx(cooldownMs: number = 320): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastCombatSfxAt < cooldownMs) return false;
    this.lastCombatSfxAt = now;
    return true;
  }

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

    // Attach interaction listeners to unlock audio cleanly across iOS Safari, Android Chrome, and Desktop
    if (typeof window !== 'undefined') {
      const cleanup = () => {
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('touchend', unlockAudio);
        window.removeEventListener('click', unlockAudio);
        window.removeEventListener('keydown', unlockAudio);
      };
      const unlockAudio = () => {
        this.initContext();
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().then(() => {
            if (this.ctx?.state === 'running') cleanup();
          }).catch(() => {});
        } else if (this.ctx?.state === 'running') {
          cleanup();
        }
      };
      window.addEventListener('pointerdown', unlockAudio, { passive: true });
      window.addEventListener('touchend', unlockAudio, { passive: true });
      window.addEventListener('click', unlockAudio, { passive: true });
      window.addEventListener('keydown', unlockAudio, { passive: true });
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

        // Warm ambient stereo delay tail on non-Eco devices so BGM breathes cleanly
        if (!isEcoModeActive()) {
          const delay = this.ctx.createDelay(0.6);
          delay.delayTime.setValueAtTime(0.24, this.ctx.currentTime);
          const feedback = this.ctx.createGain();
          feedback.gain.setValueAtTime(0.22, this.ctx.currentTime);
          const wet = this.ctx.createGain();
          wet.gain.setValueAtTime(0.14, this.ctx.currentTime);
          this.bgmFilterNode.connect(delay);
          delay.connect(feedback);
          feedback.connect(delay);
          delay.connect(wet);
          wet.connect(this.bgmGainNode);
        }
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

  // Preload minimal UI & swing sounds only (avoid decoding 18 buffers up front into RAM)
  public preloadCoreSounds() {
    const coreList = [
      'sys_select1.wav',
      'test_swing1.wav',
      'battle_1.wav',
    ];
    coreList.forEach(name => this.loadSample(name));
  }

  // Load and cache a studio sample (MP3 with WAV fallback, capped LRU map)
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
        let response = await fetch(`./sounds/feh/${resolvedName}`);
        if (!response.ok && resolvedName !== filename) {
          response = await fetch(`./sounds/feh/${filename}`);
        }
        if (!response.ok) return null;
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await this.ctx!.decodeAudioData(arrayBuffer);
        if (this.bufferCache.size >= 24) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey) this.bufferCache.delete(oldestKey);
        }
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
      // 1. HAVEN (Warm Town Sanctuary: Gentle acoustic-like triangle & sine lullaby)
      haven: {
        bpm: 94,
        drums: false,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'sine', filterHz: 1550, leadVol: 0.068, ambientKind: 'chime' },
        lead: [
          E5, null, null, null, G5, null, null, null, C6, null, B5, null, A5, null, G5, null,
          E5, null, null, null, D5, null, C5, null, D5, null, null, null, null, null, null, null,
          E5, null, null, null, G5, null, A5, null, G5, null, null, null, E5, null, D5, null,
          C5, null, null, null, D5, null, E5, null, C5, null, null, null, null, null, null, null,
        ],
        leadB: [
          A5, null, null, null, G5, null, E5, null, F5, null, null, null, E5, null, D5, null,
          E5, null, null, null, C5, null, A4, null, D5, null, null, null, null, null, null, null,
          G5, null, null, null, E5, null, F5, null, G5, null, null, null, A5, null, B5, null,
          C6, null, null, null, G5, null, E5, null, C5, null, null, null, null, null, null, null,
        ],
        harmony: [
          C4, null, G4, null, E4, null, G4, null, F4, null, C5, null, C4, null, G4, null,
          A3, null, E4, null, F4, null, C5, null, G3, null, D4, null, B3, null, D4, null,
          C4, null, G4, null, E4, null, B4, null, F4, null, C5, null, C4, null, G4, null,
          F4, null, C5, null, G3, null, D4, null, C4, null, G4, null, null, null, null, null,
        ],
        harmonyB: [
          F4, null, C5, null, E4, null, B4, null, D4, null, A4, null, G3, null, D4, null,
          A3, null, E4, null, F4, null, C5, null, G3, null, D4, null, B3, null, null, null,
          E4, null, B4, null, A3, null, E4, null, F4, null, C5, null, G4, null, D5, null,
          C4, null, G4, null, G3, null, D4, null, C4, null, null, null, null, null, null, null,
        ],
        bass: [
          C3, null, null, null, G3, null, null, null, F3, null, null, null, C3, null, null, null,
          A2, null, null, null, F3, null, null, null, G2, null, null, null, D3, null, null, null,
          C3, null, null, null, E3, null, null, null, F3, null, null, null, C3, null, null, null,
          F3, null, null, null, G2, null, null, null, C3, null, null, null, null, null, null, null,
        ],
        bassB: [
          F3, null, null, null, E3, null, null, null, D3, null, null, null, G2, null, null, null,
          A2, null, null, null, F3, null, null, null, G2, null, null, null, D3, null, null, null,
          E3, null, null, null, A2, null, null, null, F3, null, null, null, G3, null, null, null,
          C3, null, null, null, G2, null, null, null, C3, null, null, null, null, null, null, null,
        ],
      },

      // 2. MEADOW / Plains (Lyrical breeze adventure: warm flute triangle, generous rests)
      meadow: {
        bpm: 108,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 1850, leadVol: 0.068, ambientKind: 'wind' },
        lead: [
          F5, null, null, null, A5, null, C6, null, A5, null, G5, null, F5, null, null, null,
          D5, null, null, null, F5, null, A5, null, G5, null, null, null, E5, null, null, null,
          F5, null, G5, null, A5, null, C6, null, D6, null, C6, null, A5, null, G5, null,
          F5, null, null, null, E5, null, D5, null, F5, null, null, null, null, null, null, null,
        ],
        leadB: [
          C6, null, null, null, D6, null, C6, null, A5, null, null, null, G5, null, F5, null,
          G5, null, null, null, A5, null, G5, null, E5, null, null, null, C5, null, null, null,
          D5, null, E5, null, F5, null, A5, null, G5, null, A5, null, B4, null, C5, null,
          D5, null, null, null, G5, null, E5, null, F5, null, null, null, null, null, null, null,
        ],
        harmony: [
          A4, null, C5, null, F4, null, C5, null, C4, null, G4, null, A4, null, F4, null,
          D4, null, A4, null, F4, null, A4, null, C4, null, G4, null, C4, null, null, null,
          A4, null, C5, null, F4, null, A4, null, D4, null, A4, null, C4, null, G4, null,
          A4, null, F4, null, C4, null, G4, null, A4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          F4, null, A4, null, D4, null, A4, null, A3, null, E4, null, D4, null, A4, null,
          C4, null, G4, null, E4, null, G4, null, C4, null, G4, null, null, null, null, null,
          D4, null, A4, null, F4, null, C5, null, C4, null, G4, null, G3, null, D4, null,
          A3, null, F4, null, C4, null, G4, null, F4, null, null, null, null, null, null, null,
        ],
        bass: [
          F3, null, null, null, C3, null, null, null, C3, null, null, null, F3, null, null, null,
          D3, null, null, null, A2, null, null, null, C3, null, null, null, G2, null, null, null,
          F3, null, null, null, C3, null, null, null, D3, null, null, null, C3, null, null, null,
          F3, null, null, null, C3, null, null, null, F3, null, null, null, null, null, null, null,
        ],
        bassB: [
          F3, null, null, null, D3, null, null, null, A2, null, null, null, D3, null, null, null,
          C3, null, null, null, E3, null, null, null, C3, null, null, null, G2, null, null, null,
          D3, null, null, null, F3, null, null, null, C3, null, null, null, G2, null, null, null,
          A2, null, null, null, C3, null, null, null, F3, null, null, null, null, null, null, null,
        ],
      },

      // 3. FOREST / Mystic Woods (Soft Dorian woodwind sine, dappled forest stillness)
      forest: {
        bpm: 98,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'triangle', bassWave: 'sine', filterHz: 1700, leadVol: 0.072, ambientKind: 'chime' },
        lead: [
          E5, null, null, null, G5, null, B5, null, A5, null, G5, null, Fp5, null, null, null,
          E5, null, null, null, D5, null, B4, null, D5, null, null, null, null, null, null, null,
          E5, null, G5, null, A5, null, B5, null, D6, null, C6, null, B5, null, null, null,
          A5, null, null, null, G5, null, Fp5, null, E5, null, null, null, null, null, null, null,
        ],
        leadB: [
          B5, null, null, null, D6, null, E6, null, D6, null, B5, null, A5, null, null, null,
          G5, null, null, null, E5, null, Fp5, null, G5, null, null, null, null, null, null, null,
          A5, null, null, null, G5, null, E5, null, Fp5, null, null, null, D5, null, B4, null,
          C5, null, null, null, D5, null, Fp5, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, null, B4, null, G4, null, B4, null, D4, null, A4, null, Fp4, null, null, null,
          C4, null, G4, null, B3, null, Fp4, null, G3, null, D4, null, null, null, null, null,
          A3, null, E4, null, G4, null, D5, null, B3, null, Fp4, null, E4, null, B4, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          G4, null, D5, null, E4, null, B4, null, D4, null, A4, null, B3, null, Fp4, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, B4, null, null, null, null, null,
          A3, null, E4, null, C4, null, G4, null, D4, null, A4, null, B3, null, Fp4, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, null, null, null, null, null, null,
        ],
        bass: [
          E3, null, null, null, null, null, null, null, D3, null, null, null, null, null, null, null,
          C3, null, null, null, B2, null, null, null, G2, null, null, null, null, null, null, null,
          A2, null, null, null, G2, null, null, null, B2, null, null, null, E3, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
        ],
        bassB: [
          G2, null, null, null, E3, null, null, null, D3, null, null, null, B2, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
          A2, null, null, null, C3, null, null, null, D3, null, null, null, B2, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
        ],
      },

      // 4. VOLCANO / Infernal Caldera (Warm brooding D-minor pulse, deep filtered bass without harsh buzz)
      volcano: {
        bpm: 116,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 1550, leadVol: 0.068, ambientKind: 'ember' },
        lead: [
          D5, null, null, null, F5, null, G5, null, Gp5, null, null, null, G5, null, F5, null,
          D5, null, null, null, C5, null, D5, null, F5, null, null, null, null, null, null, null,
          A5, null, null, null, C6, null, A5, null, G5, null, null, null, F5, null, D5, null,
          G5, null, F5, null, D5, null, C5, null, D5, null, null, null, null, null, null, null,
        ],
        leadB: [
          Ap5, null, null, null, A5, null, G5, null, F5, null, null, null, G5, null, A5, null,
          C6, null, null, null, A5, null, G5, null, F5, null, null, null, null, null, null, null,
          D5, null, F5, null, G5, null, Gp5, null, A5, null, G5, null, F5, null, E5, null,
          F5, null, D5, null, C5, null, A4, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          D4, null, A4, null, F4, null, A4, null, G4, null, D5, null, F4, null, A4, null,
          E4, null, C5, null, D4, null, A4, null, C4, null, G4, null, null, null, null, null,
          F4, null, C5, null, A4, null, E5, null, G4, null, D5, null, F4, null, A4, null,
          G4, null, D5, null, E4, null, C5, null, D4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          G4, null, D5, null, G4, null, Ap4, null, F4, null, C5, null, G4, null, D5, null,
          A4, null, E5, null, G4, null, D5, null, F4, null, C5, null, null, null, null, null,
          D4, null, A4, null, G4, null, D5, null, A4, null, E5, null, E4, null, B4, null,
          F4, null, C5, null, E4, null, G4, null, D4, null, null, null, null, null, null, null,
        ],
        bass: [
          D3, null, null, null, A2, null, D3, null, G2, null, null, null, D3, null, null, null,
          C3, null, null, null, D3, null, null, null, C3, null, G2, null, null, null, null, null,
          D3, null, null, null, A2, null, null, null, G2, null, null, null, D3, null, null, null,
          G2, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
        ],
        bassB: [
          G2, null, null, null, D3, null, null, null, F3, null, null, null, G2, null, null, null,
          A2, null, null, null, G2, null, null, null, F3, null, null, null, null, null, null, null,
          D3, null, null, null, G2, null, null, null, A2, null, null, null, E3, null, null, null,
          F3, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
        ],
      },

      // 5. WATER / Sunken Abyss (Tranquil underwater sine harp, dreamy tide sway)
      water: {
        bpm: 92,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'sine', filterHz: 1450, leadVol: 0.072, ambientKind: 'water' },
        lead: [
          A4, null, null, null, C5, null, E5, null, G5, null, null, null, F5, null, E5, null,
          D5, null, null, null, C5, null, null, null, E5, null, D5, null, C5, null, null, null,
          A4, null, C5, null, D5, null, E5, null, G5, null, null, null, A5, null, G5, null,
          E5, null, null, null, D5, null, C5, null, A4, null, null, null, null, null, null, null,
        ],
        leadB: [
          E5, null, null, null, G5, null, A5, null, C6, null, null, null, B5, null, G5, null,
          F5, null, null, null, E5, null, D5, null, C5, null, null, null, null, null, null, null,
          D5, null, null, null, F5, null, A5, null, G5, null, null, null, E5, null, C5, null,
          D5, null, null, null, E5, null, B4, null, A4, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, null, C5, null, A4, null, E4, null, D4, null, A4, null, C4, null, G4, null,
          D4, null, F4, null, A4, null, F4, null, C4, null, G4, null, null, null, null, null,
          E4, null, A4, null, G4, null, D5, null, C4, null, G4, null, E4, null, G4, null,
          D4, null, A4, null, E4, null, B4, null, E4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          C4, null, G4, null, A3, null, E4, null, F4, null, C5, null, G4, null, D5, null,
          D4, null, A4, null, G3, null, D4, null, C4, null, G4, null, null, null, null, null,
          D4, null, A4, null, F4, null, C5, null, C4, null, G4, null, E4, null, B4, null,
          D4, null, A4, null, E4, null, B4, null, A3, null, null, null, null, null, null, null,
        ],
        bass: [
          A2, null, null, null, E3, null, null, null, D3, null, null, null, C3, null, null, null,
          D3, null, null, null, A2, null, null, null, C3, null, null, null, null, null, null, null,
          A2, null, null, null, G2, null, null, null, C3, null, null, null, G2, null, null, null,
          D3, null, null, null, E3, null, null, null, A2, null, null, null, null, null, null, null,
        ],
        bassB: [
          C3, null, null, null, A2, null, null, null, F3, null, null, null, G2, null, null, null,
          D3, null, null, null, G2, null, null, null, C3, null, null, null, null, null, null, null,
          D3, null, null, null, F3, null, null, null, C3, null, null, null, E3, null, null, null,
          D3, null, null, null, E3, null, null, null, A2, null, null, null, null, null, null, null,
        ],
      },

      // 6. FROST / Snow & Ice (Delicate crystalline music-box bells, serene snowfall)
      frost: {
        bpm: 96,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'sine', filterHz: 2600, leadVol: 0.068, ambientKind: 'frost' },
        lead: [
          C6, null, null, null, B5, null, G5, null, E5, null, null, null, A5, null, G5, null,
          F5, null, null, null, A5, null, G5, null, E5, null, null, null, null, null, null, null,
          E5, null, G5, null, C6, null, D6, null, B5, null, null, null, G5, null, A5, null,
          G5, null, E5, null, D5, null, B4, null, C5, null, null, null, null, null, null, null,
        ],
        leadB: [
          A5, null, null, null, C6, null, D6, null, E6, null, null, null, D6, null, C6, null,
          B5, null, null, null, G5, null, A5, null, G5, null, null, null, null, null, null, null,
          F5, null, null, null, A5, null, C6, null, B5, null, null, null, G5, null, F5, null,
          E5, null, null, null, D5, null, G5, null, C5, null, null, null, null, null, null, null,
        ],
        harmony: [
          C5, null, G5, null, B4, null, G5, null, A4, null, E5, null, G4, null, D5, null,
          F4, null, C5, null, D4, null, A4, null, G4, null, D5, null, null, null, null, null,
          E4, null, C5, null, G4, null, D5, null, G4, null, B4, null, F4, null, C5, null,
          E4, null, C5, null, G4, null, D5, null, C5, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          A4, null, E5, null, F4, null, C5, null, C5, null, G5, null, G4, null, D5, null,
          G4, null, D5, null, E4, null, B4, null, C4, null, G4, null, null, null, null, null,
          F4, null, C5, null, A4, null, E5, null, G4, null, D5, null, F4, null, C5, null,
          C4, null, G4, null, G4, null, D5, null, C5, null, null, null, null, null, null, null,
        ],
        bass: [
          C3, null, null, null, B2, null, null, null, A2, null, null, null, G2, null, null, null,
          F3, null, null, null, D3, null, null, null, G2, null, null, null, null, null, null, null,
          C3, null, null, null, G2, null, null, null, G2, null, null, null, F3, null, null, null,
          C3, null, null, null, G2, null, null, null, C3, null, null, null, null, null, null, null,
        ],
        bassB: [
          A2, null, null, null, F3, null, null, null, C3, null, null, null, G2, null, null, null,
          G2, null, null, null, E3, null, null, null, C3, null, null, null, null, null, null, null,
          F3, null, null, null, A2, null, null, null, G2, null, null, null, F3, null, null, null,
          C3, null, null, null, G2, null, null, null, C3, null, null, null, null, null, null, null,
        ],
      },

      // 7. PEAKS / Galebreak Crags (Warm sweeping mountain horizon ballad)
      peaks: {
        bpm: 112,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 1950, leadVol: 0.068, ambientKind: 'wind' },
        lead: [
          G5, null, null, null, B5, null, D6, null, C6, null, B5, null, A5, null, null, null,
          G5, null, null, null, Fp5, null, D5, null, E5, null, null, null, null, null, null, null,
          G5, null, A5, null, B5, null, C6, null, D6, null, B5, null, A5, null, G5, null,
          A5, null, null, null, B5, null, A5, null, G5, null, null, null, null, null, null, null,
        ],
        leadB: [
          D6, null, null, null, E6, null, D6, null, C6, null, null, null, B5, null, A5, null,
          B5, null, null, null, G5, null, A5, null, Fp5, null, null, null, D5, null, null, null,
          E5, null, G5, null, A5, null, B5, null, C6, null, D6, null, B5, null, G5, null,
          A5, null, null, null, D6, null, Fp5, null, G5, null, null, null, null, null, null, null,
        ],
        harmony: [
          B4, null, G5, null, D4, null, B4, null, C4, null, G4, null, D4, null, A4, null,
          E4, null, B4, null, D4, null, A4, null, E4, null, B4, null, null, null, null, null,
          B4, null, D5, null, C4, null, G4, null, A4, null, E5, null, G4, null, D5, null,
          C4, null, A4, null, D4, null, Fp4, null, G4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          G4, null, D5, null, B4, null, Fp5, null, C4, null, G4, null, D4, null, A4, null,
          E4, null, B4, null, C4, null, G4, null, D4, null, A4, null, null, null, null, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, B4, null, B3, null, G4, null,
          C4, null, A4, null, D4, null, A4, null, G4, null, null, null, null, null, null, null,
        ],
        bass: [
          G3, null, null, null, D3, null, null, null, A3, null, null, null, D3, null, null, null,
          E3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
          G3, null, null, null, C3, null, null, null, A3, null, null, null, G3, null, null, null,
          C3, null, null, null, D3, null, null, null, G3, null, null, null, null, null, null, null,
        ],
        bassB: [
          G3, null, null, null, B2, null, null, null, C3, null, null, null, D3, null, null, null,
          E3, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, G2, null, null, null,
          C3, null, null, null, D3, null, null, null, G3, null, null, null, null, null, null, null,
        ],
      },

      // 8. DESERT / Golden Mirage Sands (Warm exotic harmonic minor caravan groove)
      desert: {
        bpm: 106,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'sine', bassWave: 'triangle', filterHz: 1700, leadVol: 0.068, ambientKind: 'wind' },
        lead: [
          D5, null, null, null, Dp5, null, Fp5, null, G5, null, null, null, Fp5, null, Dp5, null,
          D5, null, null, null, C5, null, Ap4, null, D5, null, null, null, null, null, null, null,
          Dp5, null, null, null, Fp5, null, Dp5, null, D5, null, C5, null, Ap4, null, C5, null,
          D5, null, Dp5, null, C5, null, Ap4, null, D5, null, null, null, null, null, null, null,
        ],
        leadB: [
          A5, null, null, null, G5, null, Fp5, null, Dp5, null, null, null, Fp5, null, G5, null,
          A5, null, null, null, G5, null, Fp5, null, D5, null, null, null, null, null, null, null,
          G5, null, null, null, Fp5, null, Dp5, null, D5, null, null, null, Fp5, null, Dp5, null,
          C5, null, Ap4, null, Dp5, null, C5, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          Fp4, null, D5, null, G4, null, Dp5, null, Fp4, null, A4, null, Dp4, null, Fp4, null,
          Fp4, null, A4, null, C4, null, G4, null, Fp4, null, D5, null, null, null, null, null,
          G4, null, Dp5, null, Fp4, null, A4, null, Dp4, null, Fp4, null, C4, null, G4, null,
          Fp4, null, A4, null, Dp4, null, Fp4, null, Fp4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          Fp4, null, C5, null, G4, null, Dp5, null, Fp4, null, A4, null, G4, null, Dp5, null,
          Fp4, null, A4, null, G4, null, Ap4, null, Fp4, null, D5, null, null, null, null, null,
          G4, null, Ap4, null, Fp4, null, A4, null, Fp4, null, D5, null, G4, null, Dp5, null,
          C4, null, G4, null, Dp4, null, Fp4, null, Fp4, null, null, null, null, null, null, null,
        ],
        bass: [
          D3, null, null, null, Dp3, null, null, null, D3, null, null, null, C3, null, null, null,
          D3, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
          Dp3, null, null, null, Dp3, null, null, null, D3, null, null, null, C3, null, null, null,
          D3, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
        ],
        bassB: [
          D3, null, null, null, G2, null, null, null, Dp3, null, null, null, D3, null, null, null,
          D3, null, null, null, Dp3, null, null, null, D3, null, null, null, null, null, null, null,
          G2, null, null, null, D3, null, null, null, Dp3, null, null, null, D3, null, null, null,
          C3, null, null, null, Dp3, null, null, null, D3, null, null, null, null, null, null, null,
        ],
      },

      // 9. SACRED / Shinto Shrine & Sanctum (Calm pentatonic bells & koto warmth)
      sacred: {
        bpm: 92,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'sine', filterHz: 2300, leadVol: 0.072, ambientKind: 'chime' },
        lead: [
          D5, null, null, null, F5, null, G5, null, A5, null, null, null, C6, null, A5, null,
          G5, null, null, null, F5, null, D5, null, C5, null, null, null, null, null, null, null,
          D5, null, G5, null, A5, null, C6, null, D6, null, null, null, C6, null, A5, null,
          G5, null, null, null, F5, null, C5, null, D5, null, null, null, null, null, null, null,
        ],
        leadB: [
          A5, null, null, null, G5, null, F5, null, G5, null, null, null, A5, null, C6, null,
          D6, null, null, null, C6, null, A5, null, G5, null, null, null, null, null, null, null,
          F5, null, null, null, G5, null, A5, null, G5, null, null, null, F5, null, D5, null,
          C5, null, null, null, F5, null, G5, null, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          D4, null, A4, null, C4, null, G4, null, F4, null, C5, null, C4, null, G4, null,
          G4, null, D5, null, F4, null, C5, null, C4, null, G4, null, null, null, null, null,
          D4, null, A4, null, G4, null, D5, null, A4, null, E5, null, F4, null, C5, null,
          G4, null, D5, null, C4, null, G4, null, D4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          F4, null, C5, null, C4, null, G4, null, D4, null, A4, null, F4, null, C5, null,
          G4, null, D5, null, A4, null, E5, null, G4, null, D5, null, null, null, null, null,
          D4, null, A4, null, F4, null, C5, null, C4, null, G4, null, G3, null, D4, null,
          C4, null, G4, null, G3, null, D4, null, D4, null, null, null, null, null, null, null,
        ],
        bass: [
          D3, null, null, null, C3, null, null, null, F3, null, null, null, C3, null, null, null,
          G2, null, null, null, F3, null, null, null, C3, null, null, null, null, null, null, null,
          D3, null, null, null, G3, null, null, null, A3, null, null, null, F3, null, null, null,
          G2, null, null, null, C3, null, null, null, D3, null, null, null, null, null, null, null,
        ],
        bassB: [
          F3, null, null, null, C3, null, null, null, D3, null, null, null, F3, null, null, null,
          G2, null, null, null, A2, null, null, null, G2, null, null, null, null, null, null, null,
          D3, null, null, null, F3, null, null, null, C3, null, null, null, G2, null, null, null,
          C3, null, null, null, G2, null, null, null, D3, null, null, null, null, null, null, null,
        ],
      },

      // 10. FORTRESS / Imperial Citadel & Bastion (Noble filtered horn march without harsh rasp)
      fortress: {
        bpm: 114,
        drums: true,
        timbre: { leadWave: 'triangle', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 1650, leadVol: 0.068 },
        lead: [
          E5, null, null, null, G5, null, Fp5, null, E5, null, null, null, B4, null, E5, null,
          G5, null, null, null, B5, null, A5, null, Fp5, null, null, null, null, null, null, null,
          C6, null, null, null, B5, null, A5, null, G5, null, Fp5, null, G5, null, A5, null,
          G5, null, Fp5, null, E5, null, D5, null, E5, null, null, null, null, null, null, null,
        ],
        leadB: [
          B5, null, null, null, D6, null, C6, null, B5, null, null, null, G5, null, Fp5, null,
          A5, null, null, null, C6, null, B5, null, G5, null, null, null, null, null, null, null,
          E5, null, Fp5, null, G5, null, A5, null, B5, null, A5, null, G5, null, Fp5, null,
          E5, null, null, null, D5, null, Fp5, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, null, B4, null, C4, null, G4, null, D4, null, A4, null, E4, null, B4, null,
          G4, null, D5, null, D4, null, A4, null, B3, null, Fp4, null, null, null, null, null,
          A4, null, E5, null, G4, null, D5, null, D4, null, A4, null, G4, null, D5, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          G4, null, D5, null, C4, null, G4, null, G4, null, D5, null, E4, null, B4, null,
          A4, null, E5, null, D4, null, A4, null, G4, null, D5, null, null, null, null, null,
          C4, null, G4, null, D4, null, A4, null, G4, null, D5, null, B3, null, Fp4, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, null, null, null, null, null, null,
        ],
        bass: [
          E3, null, null, null, C3, null, null, null, D3, null, null, null, E3, null, null, null,
          G3, null, null, null, D3, null, null, null, B2, null, null, null, null, null, null, null,
          A2, null, null, null, G2, null, null, null, D3, null, null, null, G2, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
        ],
        bassB: [
          G3, null, null, null, C3, null, null, null, G3, null, null, null, E3, null, null, null,
          A2, null, null, null, D3, null, null, null, G2, null, null, null, null, null, null, null,
          C3, null, null, null, D3, null, null, null, G2, null, null, null, B2, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
        ],
      },

      // 11. FARPLANE / Celestial Nexus (Spacious ethereal void pad & astral bells)
      farplane: {
        bpm: 94,
        drums: false,
        timbre: { leadWave: 'sine', harmonyWave: 'sine', bassWave: 'sine', filterHz: 1850, leadVol: 0.072, ambientKind: 'void' },
        lead: [
          B5, null, null, null, G5, null, Fp5, null, E5, null, null, null, G5, null, B5, null,
          C6, null, null, null, B5, null, A5, null, G5, null, null, null, null, null, null, null,
          G5, null, B5, null, E6, null, D6, null, B5, null, null, null, A5, null, B5, null,
          G5, null, null, null, Fp5, null, D5, null, E5, null, null, null, null, null, null, null,
        ],
        leadB: [
          E6, null, null, null, D6, null, B5, null, C6, null, null, null, A5, null, B5, null,
          G5, null, null, null, Fp5, null, E5, null, D5, null, null, null, null, null, null, null,
          C5, null, E5, null, G5, null, B5, null, A5, null, null, null, G5, null, Fp5, null,
          G5, null, null, null, Fp5, null, B4, null, E5, null, null, null, null, null, null, null,
        ],
        harmony: [
          E4, null, B4, null, D4, null, A4, null, E4, null, B4, null, G4, null, D5, null,
          A4, null, E5, null, G4, null, D5, null, D4, null, A4, null, null, null, null, null,
          E4, null, B4, null, G4, null, D5, null, E4, null, B4, null, D4, null, A4, null,
          C4, null, G4, null, D4, null, A4, null, E4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          C4, null, G4, null, B3, null, Fp4, null, A3, null, E4, null, D4, null, A4, null,
          E4, null, B4, null, C4, null, G4, null, B3, null, Fp4, null, null, null, null, null,
          C4, null, G4, null, E4, null, B4, null, A3, null, E4, null, D4, null, A4, null,
          E4, null, B4, null, B3, null, Fp4, null, E4, null, null, null, null, null, null, null,
        ],
        bass: [
          E3, null, null, null, D3, null, null, null, E3, null, null, null, G2, null, null, null,
          A2, null, null, null, G2, null, null, null, D3, null, null, null, null, null, null, null,
          E3, null, null, null, G2, null, null, null, E3, null, null, null, D3, null, null, null,
          C3, null, null, null, D3, null, null, null, E3, null, null, null, null, null, null, null,
        ],
        bassB: [
          C3, null, null, null, B2, null, null, null, A2, null, null, null, D3, null, null, null,
          E3, null, null, null, C3, null, null, null, B2, null, null, null, null, null, null, null,
          C3, null, null, null, E3, null, null, null, A2, null, null, null, D3, null, null, null,
          E3, null, null, null, B2, null, null, null, E3, null, null, null, null, null, null, null,
        ],
      },

      // 12. BATTLE / Wild Monster Battle (Energetic RPG combat with warm filtered pulse + B bridge)
      battle: {
        bpm: 136,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2150, leadVol: 0.058, isCombat: true },
        lead: [
          D5, null, D5, F5, G5, null, Gp5, A5, F5, null, G5, F5, D5, null, C5, null,
          D5, null, F5, G5, A5, null, C6, D6, C6, A5, G5, F5, G5, null, null, null,
          A5, null, G5, null, F5, null, D5, null, F5, G5, A5, G5, F5, D5, C5, null,
          D5, F5, G5, A5, C6, A5, G5, F5, D5, null, null, null, null, null, null, null,
        ],
        leadB: [
          F5, null, A5, null, C6, null, A5, G5, F5, null, G5, A5, G5, null, E5, null,
          D5, null, F5, A5, G5, null, F5, E5, D5, null, E5, F5, E5, null, null, null,
          A5, null, C6, null, D6, null, C6, A5, G5, null, A5, G5, F5, null, D5, null,
          E5, null, G5, A5, Ap5, A5, G5, E5, D5, null, null, null, null, null, null, null,
        ],
        harmony: [
          F4, null, D5, null, G4, null, D5, null, F4, null, D5, null, E4, null, C5, null,
          F4, null, D5, null, A4, null, E5, null, F4, null, D5, null, G4, null, D5, null,
          A4, null, F5, null, G4, null, E5, null, F4, null, D5, null, E4, null, C5, null,
          F4, null, D5, null, G4, null, D5, null, F4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          F4, null, C5, null, C4, null, G4, null, D4, null, A4, null, C4, null, G4, null,
          D4, null, A4, null, G4, null, D5, null, D4, null, A4, null, C4, null, G4, null,
          A4, null, E5, null, F4, null, C5, null, G4, null, D5, null, D4, null, A4, null,
          E4, null, B4, null, G4, null, D5, null, D4, null, null, null, null, null, null, null,
        ],
        bass: [
          D3, D3, A2, D3, G2, G2, D3, G2, F3, F3, C3, F3, C3, C3, G2, C3,
          D3, D3, A2, D3, A2, A2, E3, A2, F3, F3, C3, F3, G2, G2, D3, G2,
          F3, F3, C3, F3, E3, E3, B2, E3, D3, D3, A2, D3, C3, C3, G2, C3,
          D3, D3, A2, D3, G2, G2, D3, G2, D3, null, null, null, null, null, null, null,
        ],
        bassB: [
          F3, F3, C3, F3, C3, C3, G2, C3, D3, D3, A2, D3, C3, C3, G2, C3,
          D3, D3, A2, D3, G2, G2, D3, G2, D3, D3, A2, D3, C3, C3, G2, C3,
          A2, A2, E3, A2, F3, F3, C3, F3, G2, G2, D3, G2, D3, D3, A2, D3,
          E3, E3, B2, E3, G2, G2, D3, G2, D3, null, null, null, null, null, null, null,
        ],
      },

      // 13. BOSS / World Boss & Dungeon Boss (Dramatic epic showdown with Verse & Climax B)
      boss: {
        bpm: 142,
        drums: true,
        timbre: { leadWave: 'square', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2250, leadVol: 0.058, isCombat: true },
        lead: [
          D5, null, F5, A5, D6, null, C6, Ap5, A5, null, G5, F5, G5, A5, F5, E5,
          D5, null, F5, A5, D6, null, F6, E6, D6, C6, D6, A5, F5, null, null, null,
          A5, null, Ap5, C6, D6, null, Dp6, D6, C6, Ap5, A5, G5, F5, E5, D5, F5,
          A5, null, D6, F6, E6, D6, C6, Ap5, D5, null, null, null, null, null, null, null,
        ],
        leadB: [
          F5, null, G5, A5, C6, null, Ap5, A5, G5, null, A5, Ap5, C6, null, A5, G5,
          A5, null, C6, D6, E6, null, D6, C6, Ap5, A5, G5, F5, E5, null, null, null,
          D5, null, E5, F5, G5, null, A5, Ap5, C6, D6, Dp6, D6, C6, Ap5, A5, G5,
          F5, null, G5, A5, C6, D6, E6, C6, D6, null, null, null, null, null, null, null,
        ],
        harmony: [
          D4, null, A4, null, G4, null, D5, null, D4, null, A4, null, C4, null, G4, null,
          D4, null, A4, null, A4, null, E5, null, D4, null, A4, null, A4, null, E5, null,
          F4, null, C5, null, G4, null, D5, null, D4, null, A4, null, C4, null, G4, null,
          F4, null, D5, null, G4, null, D5, null, D4, null, null, null, null, null, null, null,
        ],
        harmonyB: [
          F4, null, C5, null, C4, null, G4, null, G4, null, D5, null, C4, null, G4, null,
          A4, null, E5, null, G4, null, D5, null, F4, null, C5, null, E4, null, B4, null,
          D4, null, A4, null, G4, null, D5, null, A4, null, E5, null, G4, null, D5, null,
          F4, null, C5, null, A4, null, E5, null, D4, null, null, null, null, null, null, null,
        ],
        bass: [
          D3, D3, A2, D3, G2, G2, D3, G2, D3, D3, A2, D3, C3, C3, G2, C3,
          D3, D3, A2, D3, A2, A2, E3, A2, D3, D3, A2, D3, A2, A2, E3, A2,
          F3, F3, C3, F3, G2, G2, D3, G2, D3, D3, A2, D3, C3, C3, G2, C3,
          D3, D3, A2, D3, G2, G2, D3, G2, D3, null, null, null, null, null, null, null,
        ],
        bassB: [
          F3, F3, C3, F3, C3, C3, G2, C3, G2, G2, D3, G2, C3, C3, G2, C3,
          A2, A2, E3, A2, G2, G2, D3, G2, F3, F3, C3, F3, E3, E3, B2, E3,
          D3, D3, A2, D3, G2, G2, D3, G2, A2, A2, E3, A2, G2, G2, D3, G2,
          F3, F3, C3, F3, A2, A2, E3, A2, D3, null, null, null, null, null, null, null,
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

  public getCurrentTrackKey(): string | null {
    return this.currentTrackKey;
  }

  // Generate a distinct, in-key combat arrangement per map/biome and boss state
  public buildCombatTrackForRealm(realmId: string, isBoss: boolean = false): ChiptuneTrackDef {
    const biomeKey = this.getTrackForRealm(realmId, false);
    const baseTrack = this.tracks[biomeKey] || this.tracks.battle;

    const COMBAT_BIOME_STYLES: Record<
      BgmTrackKey,
      { bpmBase: number; semitones: number; leadWave: OscillatorType; harmonyWave: OscillatorType; bassWave: OscillatorType; filterHz: number }
    > = {
      haven:    { bpmBase: 130, semitones: 0,  leadWave: 'triangle', harmonyWave: 'sine',     bassWave: 'triangle', filterHz: 2050 },
      meadow:   { bpmBase: 134, semitones: 2,  leadWave: 'square',   harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2250 },
      forest:   { bpmBase: 130, semitones: -1, leadWave: 'triangle', harmonyWave: 'sine',     bassWave: 'triangle', filterHz: 2050 },
      volcano:  { bpmBase: 144, semitones: -2, leadWave: 'sawtooth', harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2150 },
      water:    { bpmBase: 132, semitones: 3,  leadWave: 'triangle', harmonyWave: 'sine',     bassWave: 'triangle', filterHz: 2100 },
      frost:    { bpmBase: 136, semitones: 4,  leadWave: 'square',   harmonyWave: 'sine',     bassWave: 'triangle', filterHz: 2550 },
      peaks:    { bpmBase: 140, semitones: 5,  leadWave: 'square',   harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2350 },
      desert:   { bpmBase: 138, semitones: 1,  leadWave: 'square',   harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2200 },
      sacred:   { bpmBase: 128, semitones: 2,  leadWave: 'sine',     harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2100 },
      fortress: { bpmBase: 146, semitones: -2, leadWave: 'square',   harmonyWave: 'sawtooth', bassWave: 'sawtooth', filterHz: 2300 },
      farplane: { bpmBase: 142, semitones: -3, leadWave: 'sawtooth', harmonyWave: 'sine',     bassWave: 'triangle', filterHz: 2450 },
      battle:   { bpmBase: 136, semitones: 0,  leadWave: 'square',   harmonyWave: 'triangle', bassWave: 'triangle', filterHz: 2150 },
      boss:     { bpmBase: 142, semitones: 0,  leadWave: 'square',   harmonyWave: 'triangle', bassWave: 'sawtooth', filterHz: 2250 },
    };

    const style = COMBAT_BIOME_STYLES[biomeKey] || COMBAT_BIOME_STYLES.meadow;
    let hash = 0;
    for (let i = 0; i < realmId.length; i++) {
      hash = (hash * 31 + realmId.charCodeAt(i)) | 0;
    }
    const mapSemitoneShift = [-2, 0, 2, -1, 3][Math.abs(hash) % 5];
    const mapBpmOffset = [-3, 0, 3][Math.abs(hash >> 2) % 3];
    const pitchRatio = Math.pow(2, (style.semitones + mapSemitoneShift + (isBoss ? -1 : 0)) / 12);

    const shiftPattern = (arr?: (number | null)[]) =>
      arr ? arr.map(v => (v ? v * pitchRatio : null)) : undefined;

    const energizeBass = (arr: (number | null)[]) => {
      const shifted = arr.map(v => (v ? v * pitchRatio : null));
      for (let i = 0; i < shifted.length; i += 4) {
        const root = shifted[i];
        if (root) {
          if (i + 2 < shifted.length && shifted[i + 2] === null) {
            shifted[i + 2] = isBoss ? root * 1.498 : root;
          }
          if (isBoss && i + 3 < shifted.length && shifted[i + 3] === null && (i % 8 === 4)) {
            shifted[i + 3] = root * 2;
          }
        }
      }
      return shifted;
    };

    const energizeLead = (arr: (number | null)[]) => {
      const shifted = arr.map(v => (v ? v * pitchRatio : null));
      for (let i = 0; i + 2 < shifted.length; i += 8) {
        if (shifted[i] && shifted[i + 1] === null && shifted[i + 2] === null) {
          shifted[i + 2] = shifted[i]! * (isBoss ? 1.498 : 1.0);
        }
      }
      return shifted;
    };

    return {
      bpm: Math.min(156, Math.max(126, style.bpmBase + mapBpmOffset + (isBoss ? 8 : 0))),
      drums: true,
      timbre: {
        leadWave: isBoss && style.leadWave === 'sine' ? 'triangle' : style.leadWave,
        harmonyWave: style.harmonyWave,
        bassWave: isBoss ? 'sawtooth' : style.bassWave,
        filterHz: Math.min(2750, style.filterHz + (isBoss ? 200 : 0)),
        leadVol: isBoss ? 0.062 : 0.058,
        isCombat: true,
        ambientKind: baseTrack.timbre.ambientKind,
      },
      lead: energizeLead(baseTrack.lead),
      leadB: energizeLead(baseTrack.leadB),
      harmony: shiftPattern(baseTrack.harmony),
      harmonyB: shiftPattern(baseTrack.harmonyB),
      bass: energizeBass(baseTrack.bass),
      bassB: energizeBass(baseTrack.bassB),
    };
  }

  // Play combat BGM tailored to current map/realm and wild vs boss encounter
  public playCombatBgm(isBoss: boolean = false, realmId: string = 'whispering-glade') {
    const cleanRealm = realmId || 'whispering-glade';
    const trackKey = `combat:${cleanRealm}:${isBoss ? 'boss' : 'wild'}`;
    if (this.currentTrackKey === trackKey && this.isBgmPlaying) return;
    const combatTrack = this.buildCombatTrackForRealm(cleanRealm, isBoss);
    this.playTrack(trackKey, combatTrack);
  }

  // Main BGM Track Player with dynamic Web Audio 16th-note step sequencer
  public playTrack(trackKey: string, customTrack?: ChiptuneTrackDef) {
    if (this.currentTrackKey === trackKey && this.isBgmPlaying) {
      return;
    }

    this.initContext();
    this.stopBgm();

    this.currentTrackKey = trackKey;
    this.isBgmPlaying = true;
    this.bgmStep = 0;

    const track = customTrack || this.tracks[trackKey as BgmTrackKey] || this.tracks.haven;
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
      const barCycle = Math.floor(this.bgmStep / totalSteps);
      const macroPhase = barCycle % 4; // 0: Section A | 1: Section B | 2: Ambient Breath (or Combat Drive) | 3: Reprise
      const useSectionB = macroPhase === 1 || macroPhase === 3;
      const isCalmBreakdown = macroPhase === 2 && !timbre.isCombat;

      const stepDurationSec = stepDurationMs / 1000;
      const now = this.ctx.currentTime;
      const eco = isEcoModeActive();

      const activeLead = useSectionB ? track.leadB : track.lead;
      const activeHarmony = useSectionB ? (track.harmonyB || track.harmony) : track.harmony;
      const activeBass = useSectionB ? track.bassB : track.bass;

      // 1. LEAD CHANNEL (Sustained lyrical phrases, softened & resting during calm breakdown)
      const leadFreq = activeLead[step];
      if (leadFreq) {
        if (isCalmBreakdown) {
          // Sparse gentle bell echo on beat 1 only so ears can breathe
          if (step % 16 === 0) {
            this.playChiptuneNote(leadFreq, 'sine', stepDurationSec * 4.2, (timbre.leadVol ?? 0.068) * 0.55, now, false);
          }
        } else {
          this.playChiptuneNote(
            leadFreq,
            timbre.leadWave,
            stepDurationSec * 2.4,
            timbre.leadVol ?? 0.068,
            now,
            !eco
          );
          // Warm octave shimmer on reprise phrase
          if (!eco && macroPhase === 3 && step % 8 === 0) {
            this.playChiptuneNote(leadFreq * 2, 'sine', stepDurationSec * 2.0, 0.014, now, false);
          }
        }
      }

      // 2. HARMONY CHANNEL (Gentle chord pads, extra spacious in breakdown)
      if (activeHarmony) {
        const harmFreq = activeHarmony[step];
        if (harmFreq && (!isCalmBreakdown || step % 4 === 0)) {
          this.playChiptuneNote(harmFreq, timbre.harmonyWave, stepDurationSec * 2.6, isCalmBreakdown ? 0.032 : 0.036, now, false);
        }
      }

      // 3. BASS CHANNEL (Warm deep foundation)
      const bassFreq = activeBass[step];
      if (bassFreq && (!isCalmBreakdown || step % 8 === 0)) {
        this.playChiptuneNote(bassFreq, timbre.bassWave, stepDurationSec * 2.8, isCalmBreakdown ? 0.055 : 0.072, now, false);
      }

      // 4. DRUMS CHANNEL (Soft warm thud & whisper-light brushed shaker — omitted on calm breakdown)
      if (track.drums && !isCalmBreakdown) {
        if (step % 8 === 0) {
          this.playChiptuneKick(now);
        } else if (timbre.isCombat && step % 8 === 4) {
          this.playChiptuneKick(now);
        } else if (step % 8 === 4 || (timbre.isCombat && step % 4 === 2)) {
          this.playChiptuneHat(now);
        }
      }

      // 5. SUBTLE BIOME AMBIENT TEXTURE (Wind, Frost sparkle, Water drip, Ember pop, Shrine chime, Cosmic shimmer — skipped in Eco Mode)
      if (!eco && timbre.ambientKind && (step % 16 === 8 || (isCalmBreakdown && step % 16 === 0))) {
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

      // Smooth lyrical envelope: soft attack, warm sustain, gentle fade (no abrupt clicks)
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(vol * 0.45, startTime + duration * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.bgmFilterNode || this.bgmGainNode);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    } catch {}
  }

  // Soft low thud kick drum
  private playChiptuneKick(startTime: number) {
    if (!this.ctx || !this.bgmGainNode) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, startTime);
      osc.frequency.exponentialRampToValueAtTime(34, startTime + 0.09);

      gain.gain.setValueAtTime(0.045, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.09);

      osc.connect(gain);
      gain.connect(this.bgmGainNode);
      osc.start(startTime);
      osc.stop(startTime + 0.1);
    } catch {}
  }

  // Whisper-soft brushed shaker hat (no harsh hiss)
  private playChiptuneHat(startTime: number) {
    if (!this.ctx || !this.bgmGainNode) return;
    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, startTime);
      filter.Q.setValueAtTime(1.2, startTime);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.014, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.035);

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
    if (this.isMuted || !this.canPlayCombatSfx(320)) return;
    const elem = String(element).toUpperCase();
    switch (elem) {
      case 'FIRE':
        this.playFireSpell(false, isUlt, isSkill);
        break;
      case 'WATER':
        this.playWaterSpell(false, isUlt, isSkill);
        break;
      case 'WIND':
        this.playWindSpell(false, isUlt, isSkill);
        break;
      case 'LIGHT':
        this.playLightSpell(false, isUlt, isSkill);
        break;
      case 'DARK':
        this.playDarkSpell(false, isUlt, isSkill);
        break;
      case 'THUNDER':
        this.playSample(isUlt ? 'effect_thoron.wav' : 'effect_thunder01.wav', {
          volume: isUlt ? 0.20 : 0.16,
          pitchJitter: 0.04,
          fallback: () => this.playFireSpell(false, isUlt, isSkill)
        });
        break;
      default:
        this.playPhysicalSpell(isCrit, isUlt, isSkill);
    }
  }

  public playElementalSpellCast(element: ElementType | string = 'FIRE') {
    if (this.isMuted || !this.canPlayCombatSfx(320)) return;
    const elem = String(element).toUpperCase();
    switch (elem) {
      case 'FIRE':
        this.playSample('effect_fire_start_fld.wav', { volume: 0.14, fallback: () => this.playNoise(0.10, 0.05, 1200) });
        break;
      case 'WATER':
        this.playSample('effect_blessing_water.wav', { volume: 0.14, fallback: () => this.playTone(1318.5, 'triangle', 0.12, 0.07, 1760) });
        break;
      case 'WIND':
        this.playSample('effect_wind_start_fld.wav', { volume: 0.14, fallback: () => this.playNoise(0.09, 0.05, 1500) });
        break;
      case 'LIGHT':
        this.playSample('effect_light_start_fld.wav', { volume: 0.14, fallback: () => this.playTone(987.77, 'sine', 0.12, 0.06, 1318.5) });
        break;
      case 'DARK':
        this.playSample('effect_lopu.wav', { volume: 0.14, fallback: () => this.playTone(110, 'sawtooth', 0.14, 0.08, 55) });
        break;
      case 'THUNDER':
        this.playSample('effect_thunder_start_fld.wav', { volume: 0.14, fallback: () => this.playTone(880, 'square', 0.10, 0.07) });
        break;
      default:
        this.playSample('test_swing1.wav', { volume: 0.14, fallback: () => this.playTone(440, 'triangle', 0.10, 0.06, 880) });
    }
  }

  // Combat Actions (throttled single clean swing SFX, no stacked secondary audio)
  public playSlash(_element: string = 'PHYSICAL') {
    if (this.isMuted || !this.canPlayCombatSfx(320)) return;
    const swings = ['test_swing1.wav', 'test_swing2.wav'];
    const chosenSwing = swings[Math.floor(Math.random() * swings.length)];
    this.playSample(chosenSwing, {
      volume: 0.14,
      pitchJitter: 0.06,
      fallback: () => this.playNoise(0.07, 0.05, 1400)
    });
  }

  public playHeavyBlow(_element: string = 'PHYSICAL') {
    if (this.isMuted || !this.canPlayCombatSfx(360)) return;
    this.playSample('btl_blow1.wav', {
      volume: 0.16,
      pitchJitter: 0.05,
      fallback: () => this.playNoise(0.12, 0.06, 900)
    });
  }

  public playArrowVolley() {
    if (this.isMuted || !this.canPlayCombatSfx(320)) return;
    this.playSample('battle_bow_shot1.wav', {
      volume: 0.15,
      pitchJitter: 0.05,
      fallback: () => this.playTone(950, 'triangle', 0.08, 0.07, 1800)
    });
  }

  public playWeaknessHit() {
    if (this.isMuted || !this.canPlayCombatSfx(380)) return;
    this.playSample('effect_icewall_break01.wav', {
      volume: 0.15,
      pitchJitter: 0.04,
      fallback: () => this.playTone(1320, 'triangle', 0.09, 0.07, 2000)
    });
  }

  public playBossRoar() {
    this.triggerHaptic([25, 30, 25]);
    if (this.isMuted) return;
    this.playSample('effect_dragon_change.wav', {
      volume: 0.20,
      fallback: () => this.playTone(75, 'sawtooth', 0.4, 0.12, 45)
    });
  }

  public playBossBreak() {
    this.triggerHaptic([35, 45, 55]);
    if (this.isMuted) return;
    this.playSample('effect_wall_break01.wav', {
      volume: 0.18,
      pitchJitter: 0.04,
      fallback: () => this.playNoise(0.15, 0.08, 800)
    });
  }

  public playComboTick(_comboCount: number = 1) {
    // Muted to keep combat audio clean and lightweight
  }

  public playDebuff() {
    if (this.isMuted || !this.canPlayCombatSfx(300)) return;
    this.playSample('effect_orb_debuff.wav', {
      volume: 0.14,
      fallback: () => this.playTone(320, 'sawtooth', 0.14, 0.06, 120)
    });
  }

  public playCrit() {
    this.triggerHaptic(18);
    if (this.isMuted || !this.canPlayCombatSfx(360)) return;
    this.playSample('dmg_hundred_1.wav', {
      volume: 0.16,
      pitchJitter: 0.04,
      fallback: () => this.playNoise(0.08, 0.06, 1400)
    });
  }

  public playParry() {
    this.triggerHaptic([20, 25, 20]);
    if (this.isMuted) return;
    this.playSample('effect_anticounter.wav', {
      volume: 0.20,
      pitchJitter: 0.04,
      fallback: () => this.playTone(1760, 'triangle', 0.10, 0.10, 2400)
    });
  }

  public playHeal() {
    if (this.isMuted || !this.canPlayCombatSfx(280)) return;
    this.playSample('effect_cure_fld.wav', {
      volume: 0.17,
      fallback: () => this.playTone(523.25, 'sine', 0.14, 0.08)
    });
  }

  public playShield() {
    if (this.isMuted || !this.canPlayCombatSfx(280)) return;
    this.playSample('effect_shield01.wav', {
      volume: 0.16,
      fallback: () => this.playTone(220, 'triangle', 0.16, 0.08, 880)
    });
  }

  public playUltimate(_element?: ElementType | string) {
    if (this.isMuted) return;
    this.playSample('summon_impact.wav', {
      volume: 0.20,
      fallback: () => this.playTone(95, 'sawtooth', 0.22, 0.10, 500)
    });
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
