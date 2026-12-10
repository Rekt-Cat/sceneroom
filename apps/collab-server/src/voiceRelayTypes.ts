import type { LinkRole } from "@sceneroom/link-token";
import type { Logger } from "./logger";
import type { MemberLookup } from "./memberLookup";
import { Bucket } from "./tokenBucket";

/** A voice connection with no `voice/join` after this long is closed (ms). */
export const VOICE_JOIN_TIMEOUT_MS = 10_000;
/** The most voice connections one person may hold open in one project (two tabs, and one spare while one reconnects). */
export const VOICE_MAX_SOCKETS_PER_USER = 3;
/** Messages: a burst of this many, refilled at this many a second. */
export const VOICE_MESSAGE_BUCKET = { capacity: 100, perSecond: 20 } as const;
/** Bytes: a burst of 128 KiB, refilled at 16 KiB a second. */
export const VOICE_BYTE_BUCKET = {
  capacity: 131_072,
  perSecond: 16_384,
} as const;
/** After this many dropped messages the voice connection is closed. */
export const VOICE_MAX_DROPS = 200;
export const VOICE_CLOSE_TOO_MANY = 4429;
export const VOICE_CLOSE_NOT_ALLOWED = 4403;
/** A person who is not in the call yet may ask for the membership check once in this many ms (it costs a database query). */
export const VOICE_JOIN_CHECK_GAP_MS = 2000;

export type VoiceConnection = {
  /** What the token said (set by `onAuthenticate`). */
  context: { projectId: string; role: LinkRole; userId?: string };
  send: (payload: string) => void;
  /** Runs the callback when the connection has closed. */
  onClose: (callback: () => void) => void;
  close: (code: number, reason: string) => void;
};

export type VoiceRelayOptions = {
  logger: Logger;
  /** The most people in one call (VOICE_MAX_PEOPLE). */
  maxPeople?: number;
  /** When set, membership is checked again at every join (a token can be older than a removal). */
  members?: MemberLookup;
  /** Milliseconds. For tests. */
  now?: () => number;
  /** Makes the ids of people in a call. For tests. */
  newId?: () => string;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

export type Peer = {
  id: string;
  name: string;
  muted: boolean;
  userId: string;
  connection: VoiceConnection;
};

export type ConnectionState = {
  documentName: string;
  closed: boolean;
  /** A join that is waiting for the membership check. */
  joining: boolean;
  peerId: string | null;
  joinTimer: unknown;
  messages: Bucket;
  bytes: Bucket;
  drops: number;
  /** True after a drop was answered, until a message is accepted again (one answer per streak). */
  told: boolean;
  lastLoggedAt: number;
  /** When the last membership check for a join was started (ms). */
  lastCheckAt: number;
};

/** The state of a new voice connection: nothing joined yet, full buckets. */
export function newConnectionState(
  documentName: string,
  t: number,
): ConnectionState {
  return {
    documentName,
    closed: false,
    joining: false,
    peerId: null,
    joinTimer: null,
    messages: new Bucket(
      VOICE_MESSAGE_BUCKET.capacity,
      VOICE_MESSAGE_BUCKET.perSecond,
      t,
    ),
    bytes: new Bucket(
      VOICE_BYTE_BUCKET.capacity,
      VOICE_BYTE_BUCKET.perSecond,
      t,
    ),
    drops: 0,
    told: false,
    lastLoggedAt: -Infinity,
    lastCheckAt: -Infinity,
  };
}
