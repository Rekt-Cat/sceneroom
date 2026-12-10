export type MicProblem = {
  /** A plain sentence for the person. */
  message: string;
  /** True when trying again with plain `{ audio: true }` may work. */
  retryPlain: boolean;
};

const BLOCKED: MicProblem = {
  message:
    "The microphone is blocked. Allow it for this site in your browser, then press Join voice again.",
  retryPlain: false,
};
const NOT_FOUND: MicProblem = {
  message: "No microphone was found. Plug one in and try again.",
  retryPlain: false,
};
const IN_USE: MicProblem = {
  message:
    "The microphone is in use by another program. Close it there and try again.",
  retryPlain: false,
};
const OVERCONSTRAINED: MicProblem = {
  message: "This microphone does not support the audio settings.",
  retryPlain: true,
};
const UNKNOWN: MicProblem = {
  message: "The microphone could not be opened.",
  retryPlain: false,
};

/** Error name of getUserMedia -> what to tell the person. */
const PROBLEM_BY_NAME: Readonly<Record<string, MicProblem>> = {
  NotAllowedError: BLOCKED,
  SecurityError: BLOCKED,
  NotFoundError: NOT_FOUND,
  DevicesNotFoundError: NOT_FOUND,
  NotReadableError: IN_USE,
  TrackStartError: IN_USE,
  AbortError: IN_USE,
  OverconstrainedError: OVERCONSTRAINED,
  ConstraintNotSatisfiedError: OVERCONSTRAINED,
};

function errorName(error: unknown): string {
  if (typeof error !== "object" || error === null || !("name" in error))
    return "";
  return String((error as { name: unknown }).name);
}

/** Turns the error name of getUserMedia into words. Details are never shown, only the kind. */
export function describeMicError(error: unknown): MicProblem {
  return Object.hasOwn(PROBLEM_BY_NAME, errorName(error))
    ? PROBLEM_BY_NAME[errorName(error)]
    : UNKNOWN;
}

/** Voice needs a secure page (https, or localhost). */
export function voiceUnavailableReason(env: {
  isSecureContext: boolean;
  hasGetUserMedia: boolean;
  hasPeerConnection: boolean;
}): string | null {
  if (!env.isSecureContext) return "Voice needs a secure page (https).";
  if (!env.hasGetUserMedia || !env.hasPeerConnection)
    return "This browser cannot do voice calls.";
  return null;
}
