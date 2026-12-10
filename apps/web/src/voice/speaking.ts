/** Loudest level that counts as silence: below this, the number is clamped (dB relative to full scale). */
export const SILENCE_DB = -100;
/** Starts "speaking" above this level (dB), after it was loud for START_MS. */
export const SPEAKING_ON_DB = -45;
/** Stops "speaking" below this level (dB), after it was quiet for STOP_MS. Lower than ON so a level in between does not flicker. */
export const SPEAKING_OFF_DB = -55;
export const SPEAKING_START_MS = 100;
export const SPEAKING_STOP_MS = 400;
/** How often the level is read (ms). */
export const SPEAKING_POLL_MS = 100;

/** Level of a block of samples (each from -1 to 1) in dB: 20 * log10(rms). */
export function levelDb(samples: ArrayLike<number>): number {
  if (samples.length === 0) return SILENCE_DB;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / samples.length);
  if (rms <= 0) return SILENCE_DB;
  return Math.max(SILENCE_DB, 20 * Math.log10(rms));
}

/** Level of an AnalyserNode's byte time-domain data (128 = silence, 0 to 255). */
export function levelDbFromBytes(bytes: ArrayLike<number>): number {
  const samples = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i++)
    samples[i] = ((bytes[i] ?? 128) - 128) / 128;
  return levelDb(samples);
}

export type SpeakingDetector = {
  /** Feed a level and the time (ms); returns whether the person counts as speaking now. */
  update: (db: number, nowMs: number) => boolean;
  reset: () => void;
};

/** Speaking on after a short loud time, off after a longer quiet time (hysteresis), so the marker does not blink. */
export function createSpeakingDetector(): SpeakingDetector {
  let speaking = false;
  /** When the level first went the other way, or null. */
  let since: number | null = null;
  return {
    update(db, nowMs) {
      const crossing = speaking ? db < SPEAKING_OFF_DB : db > SPEAKING_ON_DB;
      if (!crossing) {
        since = null;
        return speaking;
      }
      since ??= nowMs;
      const needed = speaking ? SPEAKING_STOP_MS : SPEAKING_START_MS;
      if (nowMs - since >= needed) {
        speaking = !speaking;
        since = null;
      }
      return speaking;
    },
    reset() {
      speaking = false;
      since = null;
    },
  };
}
