import { PUBLIC_MUSIC_FILES } from 'virtual:music-manifest';
import { SONG_ORDER, type SongId } from '../state/cardState';

interface SongStep {
  melody?: number;
  harmony?: number;
  beats: number;
}

interface SongArrangement {
  stepSeconds: number;
  steps: SongStep[];
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const NOTE = {
  E3: 52, F3: 53, G3: 55, A3: 57, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83,
  C6: 84, D6: 86, E6: 88, G6: 91,
};

// Romantic pure-Web-Audio music-box fallback suite (plays seamlessly whenever a slot has no studio MP3 attached yet)
const FALLBACK_ARRANGEMENTS: Record<SongId, SongArrangement> = {
  // 1. Bright sparkling holiday music-box groove
  'santa-tell-me': {
    stepSeconds: 0.24,
    steps: [
      { melody: NOTE.E5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.G5, beats: 1 },
      { melody: NOTE.A5, harmony: NOTE.G4, beats: 1 },
      { melody: NOTE.G5, beats: 1 },
      { melody: NOTE.E5, harmony: NOTE.A3, beats: 1.5 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.C5, harmony: NOTE.E4, beats: 2 },
      { melody: NOTE.D5, harmony: NOTE.F3, beats: 1 },
      { melody: NOTE.E5, beats: 1 },
      { melody: NOTE.G5, harmony: NOTE.C4, beats: 1.5 },
      { melody: NOTE.E5, beats: 0.5 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 3 },
      { beats: 1 },
      { melody: NOTE.C6, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.B5, beats: 1 },
      { melody: NOTE.A5, harmony: NOTE.A3, beats: 1 },
      { melody: NOTE.G5, beats: 1 },
      { melody: NOTE.A5, harmony: NOTE.F3, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.C4, beats: 2 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.E5, beats: 1 },
      { melody: NOTE.G5, harmony: NOTE.B3, beats: 1 },
      { melody: NOTE.D5, beats: 1 },
      { melody: NOTE.C5, harmony: NOTE.C4, beats: 4 },
    ],
  },
  // 2. Classic celebratory festive chime ("We Wish You a Merry Christmas")
  'all-i-want': {
    stepSeconds: 0.24,
    steps: [
      { melody: NOTE.G4, beats: 1 },
      { melody: NOTE.C5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.C5, beats: 0.5 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.C5, harmony: NOTE.E4, beats: 0.5 },
      { melody: NOTE.B4, beats: 0.5 },
      { melody: NOTE.A4, harmony: NOTE.F4, beats: 1 },
      { melody: NOTE.A4, beats: 1 },
      { melody: NOTE.A4, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.E5, beats: 0.5 },
      { melody: NOTE.D5, harmony: NOTE.B3, beats: 0.5 },
      { melody: NOTE.C5, beats: 0.5 },
      { melody: NOTE.B4, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.G4, beats: 1 },
      { melody: NOTE.G4, harmony: NOTE.D4, beats: 1 },
      { melody: NOTE.E5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.E5, beats: 0.5 },
      { melody: NOTE.F5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.G4, beats: 0.5 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.C5, harmony: NOTE.A3, beats: 1 },
      { melody: NOTE.A4, beats: 1 },
      { melody: NOTE.G4, beats: 0.5 },
      { melody: NOTE.G4, beats: 0.5 },
      { melody: NOTE.A4, harmony: NOTE.F4, beats: 1 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.B4, harmony: NOTE.G4, beats: 1 },
      { melody: NOTE.C5, harmony: NOTE.C4, beats: 3 },
    ],
  },
  // 3. Warm nostalgic sunset-to-snowfall groove
  'every-summertime': {
    stepSeconds: 0.28,
    steps: [
      { melody: NOTE.G5, harmony: NOTE.F3, beats: 1.5 },
      { melody: NOTE.E5, beats: 0.5 },
      { melody: NOTE.D5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.E5, beats: 1 },
      { melody: NOTE.G5, harmony: NOTE.E3, beats: 1.5 },
      { melody: NOTE.A5, beats: 0.5 },
      { melody: NOTE.G5, harmony: NOTE.B3, beats: 2 },
      { melody: NOTE.E5, harmony: NOTE.A3, beats: 1 },
      { melody: NOTE.D5, beats: 1 },
      { melody: NOTE.C5, harmony: NOTE.E4, beats: 1.5 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.C4, beats: 4 },
      { melody: NOTE.A5, harmony: NOTE.F3, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.A3, beats: 1 },
      { melody: NOTE.D5, beats: 1 },
      { melody: NOTE.E5, harmony: NOTE.G3, beats: 1.5 },
      { melody: NOTE.D5, beats: 0.5 },
      { melody: NOTE.C5, harmony: NOTE.C4, beats: 4 },
    ],
  },
  // 4. Tender winter midnight nocturne ("First Love" fallback)
  'first-love': {
    stepSeconds: 0.34,
    steps: [
      { melody: NOTE.E5, harmony: NOTE.A3, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.A5, harmony: NOTE.E4, beats: 1 },
      { melody: NOTE.G5, harmony: NOTE.C4, beats: 3 },
      { melody: NOTE.D5, harmony: NOTE.F3, beats: 1.5 },
      { melody: NOTE.E5, beats: 0.5 },
      { melody: NOTE.G5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.E5, harmony: NOTE.G3, beats: 3 },
      { melody: NOTE.C6, harmony: NOTE.F3, beats: 2 },
      { melody: NOTE.B5, harmony: NOTE.C4, beats: 1 },
      { melody: NOTE.A5, harmony: NOTE.E3, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.B3, beats: 1 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 3 },
      { melody: NOTE.E5, harmony: NOTE.A3, beats: 1 },
      { melody: NOTE.G5, harmony: NOTE.E4, beats: 1 },
      { melody: NOTE.D5, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.C5, harmony: NOTE.C4, beats: 5 },
    ],
  },
  // 5. Lush snowy R&B celesta ballad ("WINTER WITHOUT YOU — XG" fallback)
  'winter-without-you': {
    stepSeconds: 0.31,
    steps: [
      { melody: NOTE.B5, harmony: NOTE.E3, beats: 1.5 },
      { melody: NOTE.A5, beats: 0.5 },
      { melody: NOTE.G5, harmony: NOTE.B3, beats: 1 },
      { melody: NOTE.E5, harmony: NOTE.G3, beats: 3 },
      { melody: NOTE.A5, harmony: NOTE.C4, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.D5, harmony: NOTE.B3, beats: 3 },
      { melody: NOTE.G5, harmony: NOTE.A3, beats: 1.5 },
      { melody: NOTE.A5, beats: 0.5 },
      { melody: NOTE.B5, harmony: NOTE.E4, beats: 2 },
      { melody: NOTE.D6, harmony: NOTE.G3, beats: 1 },
      { melody: NOTE.B5, harmony: NOTE.D4, beats: 3 },
      { melody: NOTE.A5, harmony: NOTE.F3, beats: 1.5 },
      { melody: NOTE.G5, beats: 0.5 },
      { melody: NOTE.E5, harmony: NOTE.C4, beats: 4 },
    ],
  },
};

const CHIME_SCALE = [
  NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.B5,
  NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6,
];

function matchSongSlotByFilename(filename: string): SongId | null {
  const low = filename.toLowerCase();
  if (low.includes('santa') || low.includes('ariana') || low.startsWith('01') || low.startsWith('1-') || low.startsWith('1_')) {
    return 'santa-tell-me';
  }
  if (low.includes('all') || low.includes('mariah') || low.includes('christmas') || low.startsWith('02') || low.startsWith('2-') || low.startsWith('2_')) {
    return 'all-i-want';
  }
  if (low.includes('summertime') || low.includes('niki') || low.startsWith('03') || low.startsWith('3-') || low.startsWith('3_')) {
    return 'every-summertime';
  }
  if (low.includes('first') || low.includes('utada') || low.includes('宇多田') || low.startsWith('04') || low.startsWith('4-') || low.startsWith('4_')) {
    return 'first-love';
  }
  if (low.includes('winter') || low.includes('without') || low.includes('xg') || low.startsWith('05') || low.startsWith('5-') || low.startsWith('5_')) {
    return 'winter-without-you';
  }
  return null;
}

export class MusicBoxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayL: DelayNode | null = null;
  private delayR: DelayNode | null = null;
  private hearthGain: GainNode | null = null;
  private crackleTimer: number | null = null;

  // Dual-mode audio: original studio MP3s (from public/music/ or user file import) + built-in music box fallback
  private audioEl: HTMLAudioElement | null = null;
  private trackUrls: Record<SongId, string | null>;
  private importedObjectUrls: string[] = [];

  private isPlaying = false;
  private currentSong: SongId = 'santa-tell-me';
  private stepIndex = 0;
  private nextStepTimeout: number | null = null;
  private chimeCursor = 0;
  private indoorMix = 0;
  private lastAppliedHearthMix = -1;
  private onNotePulse?: (intensity: number) => void;

  constructor() {
    this.trackUrls = {
      'santa-tell-me': PUBLIC_MUSIC_FILES['santa-tell-me'] ?? null,
      'all-i-want': PUBLIC_MUSIC_FILES['all-i-want'] ?? null,
      'every-summertime': PUBLIC_MUSIC_FILES['every-summertime'] ?? null,
      'first-love': PUBLIC_MUSIC_FILES['first-love'] ?? null,
      'winter-without-you': PUBLIC_MUSIC_FILES['winter-without-you'] ?? null,
    };
  }

  public setNotePulseListener(listener: (intensity: number) => void): void {
    this.onNotePulse = listener;
  }

  public hasOriginalAudio(song: SongId): boolean {
    return Boolean(this.trackUrls[song]);
  }

  public async refreshDevManifest(): Promise<void> {
    if (!import.meta.env.DEV) return;
    try {
      const res = await fetch('/__music_manifest.json', { cache: 'no-store' });
      if (!res.ok) return;
      const latest = (await res.json()) as Partial<Record<SongId, string>>;
      for (const id of SONG_ORDER) {
        if (latest[id] && !this.trackUrls[id]?.startsWith('blob:')) {
          this.trackUrls[id] = latest[id]!;
        }
      }
    } catch {
      // Ignore outside Vite dev server
    }
  }

  public importLocalFiles(files: FileList | File[]): { count: number; targetSong: SongId } {
    const arr = Array.from(files);
    if (arr.length === 0) return { count: 0, targetSong: this.currentSong };

    let firstBound: SongId | null = null;
    const unmatched: File[] = [];

    for (const file of arr) {
      const slot = matchSongSlotByFilename(file.name);
      if (slot) {
        const url = URL.createObjectURL(file);
        this.importedObjectUrls.push(url);
        this.trackUrls[slot] = url;
        if (!firstBound) firstBound = slot;
      } else {
        unmatched.push(file);
      }
    }

    // Bind any unmatched file(s) starting from the active slot (then remaining slots)
    if (unmatched.length > 0) {
      const startIdx = SONG_ORDER.indexOf(this.currentSong);
      unmatched.forEach((file, offset) => {
        const slot = SONG_ORDER[(startIdx + offset) % SONG_ORDER.length];
        const url = URL.createObjectURL(file);
        this.importedObjectUrls.push(url);
        this.trackUrls[slot] = url;
        if (!firstBound) firstBound = slot;
      });
    }

    const playSlot = firstBound ?? this.currentSong;
    this.setSong(playSlot, false);
    this.start();
    return { count: arr.length, targetSong: playSlot };
  }

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'metadata';
      el.volume = 0.72;
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const master = this.ctx.createGain();
      master.gain.value = 0.52;
      master.connect(this.ctx.destination);
      this.masterGain = master;

      const delayL = this.ctx.createDelay(1.0);
      const delayR = this.ctx.createDelay(1.0);
      delayL.delayTime.value = 0.19;
      delayR.delayTime.value = 0.27;

      const feedbackL = this.ctx.createGain();
      const feedbackR = this.ctx.createGain();
      feedbackL.gain.value = 0.24;
      feedbackR.gain.value = 0.24;

      const dampFilter = this.ctx.createBiquadFilter();
      dampFilter.type = 'lowpass';
      dampFilter.frequency.value = 2400;

      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.22;

      delayL.connect(dampFilter);
      dampFilter.connect(feedbackL);
      feedbackL.connect(delayR);
      delayR.connect(feedbackR);
      feedbackR.connect(delayL);

      delayL.connect(wetGain);
      delayR.connect(wetGain);
      wetGain.connect(master);

      this.delayL = delayL;
      this.delayR = delayR;

      this.setupHearthBed();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private setupHearthBed(): void {
    if (!this.ctx || !this.masterGain) return;

    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      data[i] = last * 2.6;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;

    const hearthGain = this.ctx.createGain();
    hearthGain.gain.value = this.indoorMix * 0.14;

    noise.connect(filter);
    filter.connect(hearthGain);
    hearthGain.connect(this.masterGain);
    noise.start();

    this.hearthGain = hearthGain;
    this.scheduleNextCrackle();
  }

  private scheduleNextCrackle(): void {
    if (this.crackleTimer !== null) {
      window.clearTimeout(this.crackleTimer);
    }
    const delayMs = 280 + Math.random() * 760;
    this.crackleTimer = window.setTimeout(() => {
      if (this.ctx && this.ctx.state === 'running' && this.indoorMix > 0.05) {
        this.spawnFireCrackle();
      }
      this.scheduleNextCrackle();
    }, delayMs);
  }

  private spawnFireCrackle(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.012 + Math.random() * 0.022;
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      const env = Math.pow(1 - i / sampleCount, 2.2);
      ch[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1400 + Math.random() * 2000;
    bandpass.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.value = (0.035 + Math.random() * 0.06) * this.indoorMix;

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public setIndoorMix(mix: number): void {
    const clamped = Math.max(0, Math.min(1, mix));
    this.indoorMix = clamped;
    // Throttle WebAudio parameter scheduling during 60fps doorway flights
    if (
      clamped !== 0 &&
      clamped !== 1 &&
      Math.abs(clamped - this.lastAppliedHearthMix) < 0.06
    ) {
      return;
    }
    this.lastAppliedHearthMix = clamped;
    if (this.ctx && this.hearthGain) {
      const now = this.ctx.currentTime;
      this.hearthGain.gain.cancelScheduledValues(now);
      this.hearthGain.gain.setTargetAtTime(clamped * 0.14, now, 0.35);
    }
  }

  private playTine(midi: number, velocity = 0.22, decaySec = 1.65, offsetSec = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.delayL || !this.delayR) return;

    const now = ctx.currentTime + offsetSec;
    const freq = midiToFreq(midi);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const oscPing = ctx.createOscillator();
    oscPing.type = 'sine';
    oscPing.frequency.setValueAtTime(freq * 4.18, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(velocity, now + 0.004);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(velocity * 0.16, now + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * 0.32);

    const gPing = ctx.createGain();
    gPing.gain.setValueAtTime(0.0001, now);
    gPing.gain.linearRampToValueAtTime(velocity * 0.06, now + 0.002);
    gPing.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    const voiceBus = ctx.createGain();
    voiceBus.gain.value = 1;

    osc1.connect(g1).connect(voiceBus);
    osc2.connect(g2).connect(voiceBus);
    oscPing.connect(gPing).connect(voiceBus);

    voiceBus.connect(this.masterGain);
    voiceBus.connect(this.delayL);
    voiceBus.connect(this.delayR);

    osc1.start(now);
    osc2.start(now);
    oscPing.start(now);

    osc1.stop(now + decaySec + 0.05);
    osc2.stop(now + decaySec * 0.4 + 0.05);
    oscPing.stop(now + 0.08);
  }

  public getPlaying(): boolean {
    return this.isPlaying;
  }

  public getSong(): SongId {
    return this.currentSong;
  }

  public setSong(song: SongId, restartIfPlaying = true): void {
    this.currentSong = song;
    this.stepIndex = 0;
    if (this.isPlaying && restartIfPlaying) {
      this.stopPlaybackInternals();
      this.beginPlaybackInternals();
    }
  }

  private stopPlaybackInternals(): void {
    this.clearSchedule();
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private beginPlaybackInternals(): void {
    const originalUrl = this.trackUrls[this.currentSong];
    if (originalUrl) {
      this.clearSchedule();
      const el = this.ensureAudioEl();
      if (el) {
        if (el.src !== originalUrl && !el.src.endsWith(originalUrl.replace(/^\.\//, '/'))) {
          el.src = originalUrl;
        } else {
          try {
            if (el.readyState > 0) el.currentTime = 0;
          } catch {
            // Safe ignore on iOS WebKit before metadata is ready
          }
        }
        const p = el.play();
        if (p) {
          p.catch(() => {
            // Gracefully fall back to built-in music box if browser blocks or file fails decoding
            if (this.isPlaying) {
              this.scheduleStep();
            }
          });
        }
        return;
      }
    }
    this.scheduleStep();
  }

  public start(): void {
    this.ensureContext();
    if (this.isPlaying) {
      this.stopPlaybackInternals();
      this.beginPlaybackInternals();
      return;
    }
    this.isPlaying = true;
    this.beginPlaybackInternals();
  }

  public pause(): void {
    this.isPlaying = false;
    this.stopPlaybackInternals();
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  private clearSchedule(): void {
    if (this.nextStepTimeout !== null) {
      window.clearTimeout(this.nextStepTimeout);
      this.nextStepTimeout = null;
    }
  }

  private scheduleStep(): void {
    if (!this.isPlaying) return;
    const arrangement = FALLBACK_ARRANGEMENTS[this.currentSong];
    const step = arrangement.steps[this.stepIndex % arrangement.steps.length];
    this.stepIndex = (this.stepIndex + 1) % arrangement.steps.length;

    if (step.melody !== undefined) {
      this.playTine(step.melody, 0.2, 1.75);
      this.onNotePulse?.(0.6);
    }
    if (step.harmony !== undefined) {
      this.playTine(step.harmony, 0.1, 2.25, 0.015);
    }

    const waitMs = Math.max(90, Math.round(step.beats * arrangement.stepSeconds * 1000));
    this.nextStepTimeout = window.setTimeout(() => {
      this.scheduleStep();
    }, waitMs);
  }

  public playChimeNote(preferredIndex?: number): void {
    const idx =
      preferredIndex !== undefined
        ? Math.abs(preferredIndex) % CHIME_SCALE.length
        : this.chimeCursor++ % CHIME_SCALE.length;
    const note = CHIME_SCALE[idx];
    this.playTine(note, 0.24, 1.85);
    this.playTine(note + 7, 0.055, 1.05, 0.035);
    this.onNotePulse?.(0.5);
  }

  public playStarIgnition(): void {
    const chord = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.B5, NOTE.D6, NOTE.G6];
    chord.forEach((midi, i) => {
      this.playTine(midi, 0.18, 2.2, i * 0.085);
    });
    this.onNotePulse?.(0.9);
  }

  public playSnowShake(): void {
    const notes = [NOTE.G5, NOTE.B5, NOTE.D6, NOTE.E6, NOTE.G6];
    notes.forEach((midi, i) => {
      this.playTine(midi, 0.08, 1.05, i * 0.055 + Math.random() * 0.02);
    });
  }

  public playGiftUnwrap(): void {
    const notes = [NOTE.G5, NOTE.B5, NOTE.D6, NOTE.G6];
    notes.forEach((midi, i) => {
      this.playTine(midi, 0.17, 1.35, i * 0.065);
    });
    this.onNotePulse?.(0.7);
  }

  public playConfettiPop(): void {
    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      // Crisp celebratory party-popper "pop!" burst
      const now = ctx.currentTime;
      const sampleCount = Math.floor(ctx.sampleRate * 0.09);
      const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        const env = Math.pow(1 - i / sampleCount, 3.2);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.085);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now);
    }

    // Sparkling ascending festive glissando!
    const notes = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6];
    notes.forEach((midi, i) => {
      this.playTine(midi, 0.16, 1.45, 0.025 + i * 0.042);
    });
    this.onNotePulse?.(0.8);
  }

  public playTrainWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Two gentle warm wooden steam-train whistle chords ("toot-toot!")
    const bursts: Array<[number, number]> = [
      [0, 0.24],
      [0.32, 0.42],
    ];
    for (const [startOff, dur] of bursts) {
      for (const freq of [587.33, 739.99, 880]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + startOff);
        osc.frequency.linearRampToValueAtTime(freq * 1.015, now + startOff + 0.05);
        osc.frequency.linearRampToValueAtTime(freq * 0.99, now + startOff + dur);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1350;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + startOff);
        g.gain.linearRampToValueAtTime(0.07, now + startOff + 0.035);
        g.gain.setValueAtTime(0.065, now + startOff + dur - 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);

        osc.connect(filter).connect(g).connect(this.masterGain);
        osc.start(now + startOff);
        osc.stop(now + startOff + dur + 0.03);
      }
    }
  }

  public playLampClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.035);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playPianoChord(chordIndex = 0): void {
    const chords = [
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4, NOTE.D5],
      [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5, NOTE.G5],
      [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.G4, NOTE.B4],
      [NOTE.A3, NOTE.E4, NOTE.A4, NOTE.C5, NOTE.E5],
    ];
    const chord = chords[Math.abs(chordIndex) % chords.length];
    chord.forEach((midi, i) => {
      this.playTine(midi, 0.19, 2.2, i * 0.055);
    });
    this.onNotePulse?.(0.6);
  }

  public playNutcrackerMarch(): void {
    const riff = [NOTE.G5, NOTE.G5, NOTE.A5, NOTE.B5, NOTE.C6, NOTE.G5];
    const times = [0, 0.11, 0.22, 0.33, 0.44, 0.6];
    riff.forEach((midi, i) => {
      this.playTine(midi, 0.18, 0.9, times[i]);
    });
  }

  public playClockChime(): void {
    // Classic Westminster-inspired warm golden bell chime
    const notes = [NOTE.E5, NOTE.C5, NOTE.D5, NOTE.G4];
    notes.forEach((midi, i) => {
      this.playTine(midi, 0.2, 2.5, i * 0.26);
    });
  }

  public playDrumRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const offsets = [0, 0.085, 0.17, 0.255, 0.34];
    offsets.forEach((off, idx) => {
      const now = ctx.currentTime + off;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 4 ? 175 : 152, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.075);
      g.gain.setValueAtTime(idx === 4 ? 0.22 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      osc.connect(g).connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  public playCatPurr(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(0.06, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.9);
    lfo.stop(now + 0.9);
    this.playTine(NOTE.E6, 0.08, 0.95, 0.08);
  }

  public playSleighBells(): void {
    const notes = [NOTE.E6, NOTE.G6, NOTE.D6, NOTE.E6, NOTE.G6, NOTE.C6];
    notes.forEach((n, idx) => {
      this.playTine(n, 0.11, 0.72, idx * 0.075);
    });
  }

  public playShootingStar(): void {
    // Shimmering descending celestial harp sparkle
    const notes = [NOTE.G6, NOTE.E6, NOTE.D6, NOTE.B5, NOTE.G5];
    notes.forEach((midi, idx) => {
      this.playTine(midi, 0.13 - idx * 0.014, 1.45, idx * 0.055);
    });
    this.onNotePulse?.(0.65);
  }

  public playStampCollected(): void {
    // Warm rising golden seal-stamp chime
    const notes = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6];
    notes.forEach((midi, idx) => {
      this.playTine(midi, 0.16, 1.3, idx * 0.055);
    });
    this.onNotePulse?.(0.75);
  }

  public playBreathFog(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.72;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / sampleCount;
      const env = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.35, 1.4);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(980, now + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now);
  }

  public playFireworksShow(grand = true): void {
    const ctx = this.ensureContext();
    // Synchronized with the 24-shell 4-act rising-rocket & finale salvo!
    const burstSchedule: Array<{ delay: number; rocket: boolean; finale?: boolean }> = grand
      ? [
          { delay: 0.63, rocket: true },
          { delay: 0.93, rocket: true },
          { delay: 1.63, rocket: true },
          { delay: 2.43, rocket: true },
          { delay: 2.55, rocket: false },
          { delay: 3.88, rocket: true },
          { delay: 4.63, rocket: true },
          { delay: 5.33, rocket: true },
          { delay: 5.73, rocket: true },
          { delay: 5.95, rocket: false },
          { delay: 7.13, rocket: true },
          { delay: 7.83, rocket: true },
          { delay: 8.93, rocket: true },
          { delay: 9.53, rocket: true },
          { delay: 10.53, rocket: true },
          { delay: 11.68, rocket: true, finale: true },
          { delay: 11.83, rocket: true, finale: true },
          { delay: 12.15, rocket: false, finale: true },
          { delay: 12.48, rocket: true, finale: true },
          { delay: 12.78, rocket: true, finale: true },
        ]
      : [
          { delay: 0.63, rocket: true },
          { delay: 1.03, rocket: true },
          { delay: 1.68, rocket: true },
          { delay: 2.38, rocket: true },
          { delay: 2.65, rocket: false },
        ];

    burstSchedule.forEach((ev, idx) => {
      if (ctx && this.masterGain) {
        const t0 = ctx.currentTime + ev.delay;

        // Soft ascending firework rocket whistle before burst
        if (ev.rocket && t0 - 0.52 >= ctx.currentTime) {
          const wt = t0 - 0.52;
          const wOsc = ctx.createOscillator();
          const wGain = ctx.createGain();
          wOsc.type = 'sine';
          wOsc.frequency.setValueAtTime(520 + (idx % 3) * 80, wt);
          wOsc.frequency.exponentialRampToValueAtTime(1480 + (idx % 4) * 120, wt + 0.44);
          wGain.gain.setValueAtTime(0.0001, wt);
          wGain.gain.linearRampToValueAtTime(0.022, wt + 0.14);
          wGain.gain.exponentialRampToValueAtTime(0.0001, wt + 0.48);
          wOsc.connect(wGain).connect(this.masterGain);
          wOsc.start(wt);
          wOsc.stop(wt + 0.5);
        }

        // Deep festive aerial shell boom
        const boomOsc = ctx.createOscillator();
        const boomGain = ctx.createGain();
        boomOsc.type = 'sine';
        boomOsc.frequency.setValueAtTime(ev.finale ? 142 : 122 - (idx % 3) * 12, t0);
        boomOsc.frequency.exponentialRampToValueAtTime(32, t0 + 0.36);
        boomGain.gain.setValueAtTime(0.001, t0);
        boomGain.gain.linearRampToValueAtTime(ev.finale ? 0.25 : 0.19, t0 + 0.018);
        boomGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        boomOsc.connect(boomGain).connect(this.masterGain);
        boomOsc.start(t0);
        boomOsc.stop(t0 + 0.45);

        // Sparkling multi-pop brocade crackle tail
        const crackDur = ev.finale ? 0.82 : 0.52;
        const sc = Math.floor(ctx.sampleRate * crackDur);
        const buf = ctx.createBuffer(1, sc, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < sc; i += 1) {
          const p = i / sc;
          const pop = Math.random() > (ev.finale ? 0.88 : 0.93) ? 1.0 : 0.22;
          ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 1.55) * pop;
        }
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 2300 + (idx % 4) * 480;
        hp.Q.value = 0.85;
        const ng = ctx.createGain();
        ng.gain.value = ev.finale ? 0.18 : 0.13;
        nSrc.connect(hp).connect(ng).connect(this.masterGain);
        nSrc.start(t0 + 0.02);
      }

      if (idx % 2 === 0 || ev.finale) {
        const chords = [
          [NOTE.C5, NOTE.G5, NOTE.E6],
          [NOTE.D5, NOTE.A5, NOTE.D6],
          [NOTE.E5, NOTE.B5, NOTE.G6],
          [NOTE.G5, NOTE.C6, NOTE.E6],
        ];
        const ch = chords[idx % chords.length];
        ch.forEach((m, j) => {
          this.playTine(m, ev.finale ? 0.13 : 0.1, 1.55, ev.delay + 0.04 + j * 0.055);
        });
      }
    });

    this.onNotePulse?.(1.0);
  }

  public playEnvelopeOpen(): void {
    // Soft crisp paper unfold + welcoming winter chime
    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      const now = ctx.currentTime;
      const sampleCount = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        const t = i / sampleCount;
        ch[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * 0.55;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.value = 0.16;
      src.connect(bp).connect(g).connect(this.masterGain);
      src.start(now);
    }
    const chime = [NOTE.E5, NOTE.G5, NOTE.B5, NOTE.E6];
    chime.forEach((m, i) => this.playTine(m, 0.13, 1.8, 0.04 + i * 0.06));
  }

  public playPortalChime(enteringIndoor: boolean): void {
    const notes = enteringIndoor
      ? [NOTE.G5, NOTE.E5, NOTE.C5, NOTE.G4]
      : [NOTE.C5, NOTE.G5, NOTE.B5, NOTE.E6];
    notes.forEach((midi, i) => {
      this.playTine(midi, 0.12, 1.7, i * 0.075);
    });
  }

  public dispose(): void {
    this.pause();
    if (this.crackleTimer !== null) {
      window.clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
    }
    this.importedObjectUrls.forEach((u) => URL.revokeObjectURL(u));
    this.importedObjectUrls = [];
    if (this.audioEl) {
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
