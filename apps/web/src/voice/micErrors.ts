export type MicProblem = {
  /** A plain sentence for the person. */
  message: string;
  /** True when trying again with plain `{ audio: true }` may work. */
  retryPlain: boolean;
};

/** Turns the error name of getUserMedia into words. Details are never shown, only the kind. */
export function describeMicError(error: unknown): MicProblem {
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name: unknown }).name)
      : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return {
        message:
          "The microphone is blocked. Allow it for this site in your browser, then press Join voice again.",
        retryPlain: false,
      };
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        message: "No microphone was found. Plug one in and try again.",
        retryPlain: false,
      };
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return {
        message:
          "The microphone is in use by another program. Close it there and try again.",
        retryPlain: false,
      };
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return {
        message: "This microphone does not support the audio settings.",
        retryPlain: true,
      };
    default:
      return {
        message: "The microphone could not be opened.",
        retryPlain: false,
      };
  }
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
