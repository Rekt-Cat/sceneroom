/** The STUN servers a call uses to find its public address. STUN only: no TURN (see docs/backend/VOICE.md). */
export const DEFAULT_STUN_URLS = ["stun:stun.cloudflare.com:3478"] as const;

export type VoiceNetworkConfig = {
  /** Server addresses for RTCPeerConnection; empty means none (the two browsers must reach each other on their own). */
  stunUrls: string[];
  /** Set when the setting was wrong and the default was used instead. */
  problem: string | null;
};

const STUN_URL = /^stuns?:[A-Za-z0-9.\-[\]:]+$/;

/**
 * Reads NEXT_PUBLIC_VOICE_STUN_URLS: a comma separated list, `off` for none (tests), empty for the default.
 * A `turn:` address is refused on purpose: a relay would carry people's audio through a server we would pay for.
 */
export function parseStunUrls(raw: string | undefined): VoiceNetworkConfig {
  const text = (raw ?? "").trim();
  if (text === "") return { stunUrls: [...DEFAULT_STUN_URLS], problem: null };
  if (text.toLowerCase() === "off") return { stunUrls: [], problem: null };
  const parts = text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  const bad = parts.find((part) => !STUN_URL.test(part));
  if (parts.length === 0 || bad !== undefined) {
    const why = bad?.toLowerCase().startsWith("turn")
      ? "turn: addresses are not allowed"
      : "only stun: or stuns: addresses are allowed";
    return {
      stunUrls: [...DEFAULT_STUN_URLS],
      problem: `NEXT_PUBLIC_VOICE_STUN_URLS ignored (${why}); the default is used`,
    };
  }
  return { stunUrls: parts, problem: null };
}
