import { DailyTask } from './dayFlowLogic';
import { PrayerTimeEntry } from './prayerTimes';

export type SoundEffectType = 'pop' | 'nav' | 'alert';

export interface AlertTriggerEvent {
  key: string;
  type: 'prayer' | 'task';
  titleAr: string;
  subtitleAr: string;
}

/**
 * Pure detector for prayer countdown completion and scheduled task target times.
 * Ensures each prayer or task triggers at most once per day using alertedKeys.
 */
export function detectDueAlerts(params: {
  dateKey: string;
  currentTotalSeconds: number;
  prayers: PrayerTimeEntry[];
  tasks: DailyTask[];
  alertedKeys: Set<string>;
}): AlertTriggerEvent[] {
  const { dateKey, currentTotalSeconds, prayers, tasks, alertedKeys } = params;
  const events: AlertTriggerEvent[] = [];

  for (const prayer of prayers) {
    const prayerSeconds = prayer.minutesFromMidnight * 60;
    const diff = currentTotalSeconds - prayerSeconds;
    const key = `prayer:${dateKey}:${prayer.id}`;
    if (diff >= 0 && diff <= 2 && !alertedKeys.has(key)) {
      events.push({
        key,
        type: 'prayer',
        titleAr: `حان الآن موعد صلاة ${prayer.nameAr}`,
        subtitleAr: `توقيت ${prayer.time12Ar} · أقم صلاتك يبارك الله لك في يومك`,
      });
    }
  }

  for (const task of tasks) {
    if (task.completed || !task.targetTime) continue;
    const parts = task.targetTime.split(':');
    if (parts.length !== 2) continue;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;

    const taskSeconds = h * 3600 + m * 60;
    const diff = currentTotalSeconds - taskSeconds;
    const key = `task:${dateKey}:${task.id}:${task.targetTime}`;
    if (diff >= 0 && diff <= 2 && !alertedKeys.has(key)) {
      events.push({
        key,
        type: 'task',
        titleAr: `حان موعد المهمة: ${task.title}`,
        subtitleAr: 'توكل على الله وابدأ بخطوة هادئة ومركزة',
      });
    }
  }

  return events;
}

/**
 * Generates a seamless Pink Noise Float32Array buffer (Paul Kellet algorithm)
 * for warm, soothing rainfall/wave synthesis without harsh high-frequency hiss.
 */
export function createPinkNoiseSamples(length: number): Float32Array {
  const output = new Float32Array(length);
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
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
    b6 = white * 0.115926;
    output[i] = Math.max(-1, Math.min(1, sample));
  }

  return output;
}

// Global AudioContext singleton unlocked on first screen touch/click
let audioCtx: AudioContext | null = null;
let hardwareUnlocked = false;
let listenersInstalled = false;

export function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }
  return audioCtx;
}

/**
 * Unlocks Web Audio immediately on any screen tap/click.
 */
export function unlockAudioImmediately(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    if (ctx.state !== 'closed') {
      void ctx.resume().catch(() => {
        // Ignore if not inside user gesture yet
      });
    }
    if (!hardwareUnlocked) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
        hardwareUnlocked = true;
      } catch {
        // Ignore silent unlock failure
      }
    }
  }
}

/**
 * Installs global first-touch unlock listeners so any screen tap calls audioCtx.resume() immediately.
 */
export function installGlobalAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => {};

  if (listenersInstalled) {
    return () => {};
  }

  listenersInstalled = true;
  const handleUserTouch = () => {
    unlockAudioImmediately();
  };

  const events: Array<keyof WindowEventMap> = [
    'pointerdown',
    'touchstart',
    'mousedown',
    'click',
    'keydown',
  ];

  events.forEach((evt) => {
    window.addEventListener(evt, handleUserTouch, { passive: true, capture: true });
  });

  return () => {
    listenersInstalled = false;
    events.forEach((evt) => {
      window.removeEventListener(evt, handleUserTouch, { capture: true });
    });
  };
}

function withRunningAudioContext(fn: (ctx: AudioContext) => void): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    fn(ctx);
    return;
  }

  void ctx
    .resume()
    .then(() => {
      fn(ctx);
    })
    .catch(() => {
      try {
        fn(ctx);
      } catch {
        // Ignore
      }
    });
}

/**
 * 1. Cheerful water bubble pop sound (400Hz -> 800Hz in 0.1s)
 * Played when completing a task, prayer, Rawatib, or tapping Tasbih/Zikr.
 */
export function playPopSound(): void {
  withRunningAudioContext((ctx) => {
    const now = ctx.currentTime;

    const mainOsc = ctx.createOscillator();
    const overtoneOsc = ctx.createOscillator();
    const mainGain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    mainOsc.type = 'sine';
    mainOsc.frequency.setValueAtTime(400, now);
    mainOsc.frequency.exponentialRampToValueAtTime(800, now + 0.1);

    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(600, now);
    overtoneOsc.frequency.exponentialRampToValueAtTime(1200, now + 0.09);

    mainGain.gain.setValueAtTime(0.001, now);
    mainGain.gain.linearRampToValueAtTime(0.36, now + 0.012);
    mainGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);

    overtoneGain.gain.setValueAtTime(0.001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.09, now + 0.01);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);

    mainOsc.connect(mainGain);
    overtoneOsc.connect(overtoneGain);
    mainGain.connect(ctx.destination);
    overtoneGain.connect(ctx.destination);

    mainOsc.start(now);
    overtoneOsc.start(now);
    mainOsc.stop(now + 0.14);
    overtoneOsc.stop(now + 0.12);
  });
}

/**
 * 2. Warm, soft plucked string tone when switching tabs or filters.
 */
export function playNavSound(): void {
  withRunningAudioContext((ctx) => {
    const now = ctx.currentTime;
    const notes = [
      { freq: 293.66, peak: 0.24, delay: 0 },
      { freq: 440.0, peak: 0.16, delay: 0.035 },
    ];

    notes.forEach(({ freq, peak, delay }) => {
      const start = now + delay;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const osc2Gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, start);

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, start);
      osc2Gain.gain.setValueAtTime(0.28, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, start);
      filter.frequency.exponentialRampToValueAtTime(480, start + 0.26);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.29);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.31);
      osc2.stop(start + 0.31);
    });
  });
}

/**
 * 3. Bright repeating chime for notifications and prayer/task alerts.
 */
export function playAlertSound(): void {
  withRunningAudioContext((ctx) => {
    const now = ctx.currentTime;
    const sequence = [
      { freq: 587.33, offset: 0 },
      { freq: 880.0, offset: 0.11 },
      { freq: 1174.66, offset: 0.22 },
      { freq: 587.33, offset: 0.56 },
      { freq: 880.0, offset: 0.67 },
      { freq: 1174.66, offset: 0.78 },
    ];

    sequence.forEach(({ freq, offset }) => {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const shimmer = ctx.createOscillator();
      const gain = ctx.createGain();
      const shimmerGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(freq * 2, start);
      shimmerGain.gain.setValueAtTime(0.18, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.48);

      osc.connect(gain);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      shimmer.start(start);
      osc.stop(start + 0.5);
      shimmer.stop(start + 0.5);
    });
  });
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface TrackPlaybackCallbacks {
  onEnded?: () => void;
  onError?: () => void;
  onAmbientStopped?: () => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onCanPlay?: () => void;
}

class DayFlowSoundEngine {
  private adhanAudio: HTMLAudioElement | null = null;
  private mediaAudio: HTMLAudioElement | null = null;
  private ambientNodes: {
    masterGain: GainNode;
    noiseSource: AudioBufferSourceNode;
    lfoOsc: OscillatorNode;
    padOsc1: OscillatorNode;
    padOsc2: OscillatorNode;
  } | null = null;

  public static readonly ADHAN_MP3_URL = 'https://cdn.aladhan.com/audio/adhans/a1.mp3';

  public unlock(): void {
    unlockAudioImmediately();
  }

  public playPopSound(): void {
    playPopSound();
  }

  public playNavSound(): void {
    playNavSound();
  }

  public playAlertSound(): void {
    playAlertSound();
  }

  public isAmbientActive(): boolean {
    return this.ambientNodes !== null;
  }

  /**
   * Starts soothing light rain & soft relaxation wave ambient sound.
   */
  public startAmbient(): boolean {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;
    if (ctx.state !== 'closed') {
      void ctx.resume().catch(() => {});
    }
    if (this.ambientNodes) return true;

    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    buffer.getChannelData(0).set(createPinkNoiseSamples(bufferSize));

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(140, now);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1150, now);

    const lfoOsc = ctx.createOscillator();
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(0.13, now);

    const lfoFilterGain = ctx.createGain();
    lfoFilterGain.gain.setValueAtTime(360, now);
    lfoOsc.connect(lfoFilterGain);
    lfoFilterGain.connect(lowpass.frequency);

    const padOsc1 = ctx.createOscillator();
    padOsc1.type = 'sine';
    padOsc1.frequency.setValueAtTime(130.81, now);

    const padOsc2 = ctx.createOscillator();
    padOsc2.type = 'sine';
    padOsc2.frequency.setValueAtTime(196.0, now);

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.024, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.32, now + 0.75);

    noiseSource.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(masterGain);

    padOsc1.connect(padGain);
    padOsc2.connect(padGain);
    padGain.connect(masterGain);

    masterGain.connect(ctx.destination);

    noiseSource.start(now);
    lfoOsc.start(now);
    padOsc1.start(now);
    padOsc2.start(now);

    this.ambientNodes = {
      masterGain,
      noiseSource,
      lfoOsc,
      padOsc1,
      padOsc2,
    };
    return true;
  }

  public stopAmbient(): void {
    const nodes = this.ambientNodes;
    if (!audioCtx || !nodes) {
      this.ambientNodes = null;
      return;
    }

    const now = audioCtx.currentTime;
    try {
      nodes.masterGain.gain.cancelScheduledValues(now);
      nodes.masterGain.gain.setValueAtTime(Math.max(0.0001, nodes.masterGain.gain.value), now);
      nodes.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      const stopTime = now + 0.38;
      nodes.noiseSource.stop(stopTime);
      nodes.lfoOsc.stop(stopTime);
      nodes.padOsc1.stop(stopTime);
      nodes.padOsc2.stop(stopTime);
    } catch {
      // Ignore already stopped nodes
    }
    this.ambientNodes = null;
  }

  /**
   * Plays a direct MP3 track (Quran Ayah, Naqshbandi Ibtihal, or Asma Al-Husna)
   * and respectfully stops any running Ambient Sound, Adhan, or previous track first.
   */
  public startTrack(audioUrl: string, callbacks?: TrackPlaybackCallbacks): boolean {
    unlockAudioImmediately();

    if (this.ambientNodes) {
      this.stopAmbient();
      callbacks?.onAmbientStopped?.();
    } else {
      this.stopAmbient();
      callbacks?.onAmbientStopped?.();
    }
    this.stopAdhan();
    this.stopTrack();

    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      callbacks?.onError?.();
      return false;
    }

    try {
      const audio = new Audio(audioUrl);
      audio.preload = 'auto';
      audio.volume = 0.92;
      const emitTime = () => {
        const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
        callbacks?.onTimeUpdate?.(audio.currentTime || 0, dur);
      };
      audio.ontimeupdate = emitTime;
      audio.onloadedmetadata = emitTime;
      audio.oncanplay = () => {
        emitTime();
        callbacks?.onCanPlay?.();
      };
      audio.onended = () => {
        if (this.mediaAudio === audio) {
          this.mediaAudio = null;
        }
        callbacks?.onEnded?.();
      };
      audio.onerror = () => {
        if (this.mediaAudio === audio) {
          this.mediaAudio = null;
        }
        callbacks?.onError?.();
      };

      this.mediaAudio = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (this.mediaAudio === audio) {
            this.mediaAudio = null;
          }
          callbacks?.onError?.();
        });
      }
      return true;
    } catch {
      callbacks?.onError?.();
      return false;
    }
  }

  public seekTrack(seconds: number): void {
    if (!this.mediaAudio || !Number.isFinite(seconds)) return;
    const duration = this.mediaAudio.duration;
    if (Number.isFinite(duration) && duration > 0) {
      this.mediaAudio.currentTime = Math.max(0, Math.min(duration, seconds));
    }
  }

  public stopTrack(): void {
    if (this.mediaAudio) {
      try {
        this.mediaAudio.ontimeupdate = null;
        this.mediaAudio.onloadedmetadata = null;
        this.mediaAudio.oncanplay = null;
        this.mediaAudio.pause();
        this.mediaAudio.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
      this.mediaAudio = null;
    }
  }

  public startQuranAyah(audioUrl: string, callbacks?: TrackPlaybackCallbacks): boolean {
    return this.startTrack(audioUrl, callbacks);
  }

  public stopQuranAyah(): void {
    this.stopTrack();
  }

  public startAdhan(onEnded?: () => void): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this.stopTrack();
    this.stopAdhan();

    try {
      const audio = new Audio(DayFlowSoundEngine.ADHAN_MP3_URL);
      audio.preload = 'none';
      audio.volume = 0.85;
      audio.onended = () => {
        if (this.adhanAudio === audio) {
          this.adhanAudio = null;
        }
        onEnded?.();
      };
      audio.onerror = () => {
        if (this.adhanAudio === audio) {
          this.adhanAudio = null;
        }
        playAlertSound();
      };

      this.adhanAudio = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (this.adhanAudio === audio) {
            this.adhanAudio = null;
          }
          playAlertSound();
          onEnded?.();
        });
      }
    } catch {
      playAlertSound();
      onEnded?.();
    }
  }

  public stopAdhan(): void {
    if (this.adhanAudio) {
      try {
        this.adhanAudio.pause();
        this.adhanAudio.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
      this.adhanAudio = null;
    }
  }
}

export const ADHAN_MP3_URL = DayFlowSoundEngine.ADHAN_MP3_URL;
export const soundEngine = new DayFlowSoundEngine();
