import type { VoicePerson } from "./voiceEngine";

/** A link that has not connected after this long counts as failed (ms). */
export const LINK_TIMEOUT_MS = 20_000;
/** Waits before the first and the second restart of a broken link (ms). After that: stop. */
export const RESTART_WAITS_MS = [2000, 6000] as const;
/**
 * How long the answering side waits for the offerer before it marks a link failed (ms), counted again from each offer.
 * The offerer's slowest gap between two offers is a full link timeout plus both restart waits: the timeout plans the
 * first restart, and a failure reported just before it replaces that wait with the longer second one. The margin covers
 * how much later one offer can arrive than the one before it.
 */
export const ANSWERER_WAIT_MS =
  LINK_TIMEOUT_MS +
  RESTART_WAITS_MS.reduce((sum, wait) => sum + wait, 0) +
  4000;
/** How many offers (the first one and each restart) may start the answering side's wait again. More are ignored, so a peer that keeps sending offers cannot hold a link on "connecting". */
export const MAX_OFFER_REARMS = RESTART_WAITS_MS.length + 1;
/** Network addresses that arrive before the offer is applied are kept, up to this many; more are dropped. */
export const MAX_QUEUED_CANDIDATES = 50;

/**
 * Who sends the first offer on a link. The server orders joins, so the later joiner offers to everyone already there
 * and those already there only answer: two people never offer to each other at the same moment.
 */
export function peersToOffer(listAtJoin: readonly { id: string }[]): string[] {
  return listAtJoin.map((peer) => peer.id);
}

/** How long to wait before restart number `attempt` (0 = the first), or null when the limit is reached. */
export function restartDelay(attempt: number): number | null {
  return RESTART_WAITS_MS[attempt] ?? null;
}

export function newPerson(peer: {
  id: string;
  name: string;
  muted: boolean;
}): VoicePerson {
  return { ...peer, speaking: false, link: "connecting" };
}

/** The roster functions return a new list and never change the old one. */
export function addPerson(
  people: readonly VoicePerson[],
  person: VoicePerson,
): VoicePerson[] {
  return [...people.filter((p) => p.id !== person.id), person];
}

export function removePerson(
  people: readonly VoicePerson[],
  id: string,
): VoicePerson[] {
  return people.filter((p) => p.id !== id);
}

export function updatePerson(
  people: readonly VoicePerson[],
  id: string,
  change: Partial<Pick<VoicePerson, "muted" | "speaking" | "link">>,
): VoicePerson[] {
  return people.map((p) => (p.id === id ? { ...p, ...change } : p));
}

/** The sentence under a person whose link failed. */
export function failedLinkNotice(name: string): string {
  return `Could not connect to ${name}. Your network or theirs may block direct audio.`;
}
