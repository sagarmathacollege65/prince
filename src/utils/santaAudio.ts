/**
 * Self-contained Web Audio API Christmas Jingle Bells music box + sleigh bells
 * synthesizer for Santa's mid-page sleigh flight.
 * Zero external MP3 dependencies; cleanly fades out and disposes on stop.
 */

export interface MelodyNote {
  freq: number;
  startSec: number;
  durationSec: number;
  gain?: number;
}

// Classic festive "Jingle Bells" chorus in C major (~5.4 seconds — matches Santa's flight!)
const E5 = 659.25;
const G5 = 783.99;
const C5 = 523.25;
const D5 = 587.33;
const F5 = 698.46;

export const SANTA_CHRISTMAS_MELODY: MelodyNote[] = [
  // "Jin-gle bells,"
  { freq: E5, startSec: 0.0, durationSec: 0.22 },
  { freq: E5, startSec: 0.24, durationSec: 0.22 },
  { freq: E5, startSec: 0.48, durationSec: 0.44 },
  // "Jin-gle bells,"
  { freq: E5, startSec: 0.98, durationSec: 0.22 },
  { freq: E5, startSec: 1.22, durationSec: 0.22 },
  { freq: E5, startSec: 1.46, durationSec: 0.44 },
  // "Jin-gle all the way!"
  { freq: E5, startSec: 1.96, durationSec: 0.22 },
  { freq: G5, startSec: 2.2, durationSec: 0.22 },
  { freq: C5, startSec: 2.44, durationSec: 0.3 },
  { freq: D5, startSec: 2.76, durationSec: 0.16 },
  { freq: E5, startSec: 2.94, durationSec: 0.68 },
  // "Oh what fun it is to ride!"
  { freq: F5, startSec: 3.72, durationSec: 0.2 },
  { freq: F5, startSec: 3.94, durationSec: 0.2 },
  { freq: F5, startSec: 4.16, durationSec: 0.26 },
  { freq: F5, startSec: 4.44, durationSec: 0.18 },
  { freq: F5, startSec: 4.64, durationSec: 0.2 },
  { freq: E5, startSec: 4.86, durationSec: 0.2 },
  { freq: E5, startSec: 5.08, durationSec: 0.2 },
  { freq: G5, startSec: 5.3, durationSec: 0.32, gain: 0.11 },
];

// Warm festive sleigh-chord accompaniment
const BASS_CHORDS: MelodyNote[] = [
  { freq: 261.63, startSec: 0.0, durationSec: 0.9, gain: 0.045 }, // C4
  { freq: 196.0, startSec: 0.98, durationSec: 0.9, gain: 0.045 }, // G3
  { freq: 261.63, startSec: 1.96, durationSec: 1.65, gain: 0.05 }, // C4
  { freq: 174.61, startSec: 3.72, durationSec: 1.05, gain: 0.045 }, // F3
  { freq: 261.63, startSec: 4.86, durationSec: 0.85, gain: 0.05 }, // C4
];

export const SANTA_AUDIO_DURATION_MS = 5800;

export interface SantaAudioPlaybackHandle {
  started: boolean;
  needsUserGesture: boolean;
  stop: () => void;
}

function scheduleSleighBellShake(ctx: AudioContext, dest: AudioNode, atTime: number) {
  // Subtle shimmering metallic bell cluster (high inharmonic sine partials)
  const bellPartials = [3135.96, 4186.01, 5274.04];
  bellPartials.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, atTime);
    const peak = 0.014 / (idx + 1);
    gain.gain.setValueAtTime(0.0001, atTime);
    gain.gain.exponentialRampToValueAtTime(peak, atTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, atTime + 0.19);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(atTime);
    osc.stop(atTime + 0.21);
  });
}

/**
 * Plays a cheerful ~5.5-second Christmas "Jingle Bells" theme with shimmering sleigh bells
 * right as Santa glides across the middle of the screen.
 */
export function startSantaChristmasAudio(options?: {
  allowAutoplayAttempt?: boolean;
  onEnded?: () => void;
}): SantaAudioPlaybackHandle {
  const noopHandle: SantaAudioPlaybackHandle = {
    started: false,
    needsUserGesture: true,
    stop: () => {},
  };

  if (typeof window === 'undefined') return noopHandle;

  const userActivation = (
    navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }
  ).userActivation;

  // Avoid triggering console autoplay warnings before the user has interacted
  if (!options?.allowAutoplayAttempt && userActivation && !userActivation.hasBeenActive) {
    return noopHandle;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return noopHandle;
  }

  let ctx: AudioContext;
  try {
    ctx = new AudioCtx();
  } catch {
    return noopHandle;
  }

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  if (ctx.state === 'suspended' && userActivation && !userActivation.hasBeenActive) {
    ctx.close().catch(() => {});
    return noopHandle;
  }

  const master = ctx.createGain();
  const startTime = ctx.currentTime + 0.03;
  master.gain.setValueAtTime(0.85, startTime);
  master.gain.setValueAtTime(0.85, startTime + 5.2);
  master.gain.exponentialRampToValueAtTime(0.001, startTime + 5.75);
  master.connect(ctx.destination);

  // 1. Warm Celesta / Music-Box Jingle Bells Melody
  SANTA_CHRISTMAS_MELODY.forEach((note) => {
    const t0 = startTime + note.startSec;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, t0);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(note.freq * 2, t0);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.22, t0);

    const peak = note.gain ?? 0.095;
    noteGain.gain.setValueAtTime(0.0001, t0);
    noteGain.gain.exponentialRampToValueAtTime(peak, t0 + 0.018);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.durationSec + 0.14);

    osc.connect(noteGain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(noteGain);
    noteGain.connect(master);

    osc.start(t0);
    harmonic.start(t0);
    osc.stop(t0 + note.durationSec + 0.16);
    harmonic.stop(t0 + note.durationSec + 0.16);
  });

  // 2. Soft Warm Bass Harmony
  BASS_CHORDS.forEach((chord) => {
    const t0 = startTime + chord.startSec;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(chord.freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(chord.gain ?? 0.045, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + chord.durationSec);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + chord.durationSec + 0.05);
  });

  // 3. Rhythmic Sleigh Bell Shakes every ~0.48s
  for (let beat = 0; beat < 11; beat += 1) {
    scheduleSleighBellShake(ctx, master, startTime + beat * 0.48);
  }

  let stopped = false;
  const endTimerId = window.setTimeout(() => {
    if (stopped) return;
    stopped = true;
    ctx.close().catch(() => {});
    options?.onEnded?.();
  }, SANTA_AUDIO_DURATION_MS + 120);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(endTimerId);
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 160);
    } catch {
      ctx.close().catch(() => {});
    }
    options?.onEnded?.();
  };

  return {
    started: true,
    needsUserGesture: false,
    stop,
  };
}
