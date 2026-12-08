import { randomUUID } from "node:crypto";
import type { LinkRole } from "@sceneroom/link-token";
import {
  VOICE_DEFAULT_MAX_PEOPLE,
  VOICE_MAX_MESSAGE_BYTES,
  parseVoiceClientMessage,
  type VoicePeer,
  type VoiceRefusalReason,
  type VoiceServerMessage,
} from "@sceneroom/shared";
import { parseDocumentName } from "./documentName";
import type { Logger } from "./logger";
import type { MemberLookup } from "./memberLookup";

/**
 * The relay of voice calls (docs/backend/VOICE.md). The audio goes directly between browsers; this only passes the small
 * messages they need to find each other (who is in the call, offers, answers, network addresses to try). It keeps the list
 * of people in each call in memory (nothing is saved) and sends every message to exactly one person, or to the others
 * in the call. Every rule is checked here, on the server.
 *
 * It does not know Hocuspocus: `createServer.ts` hands it a small `VoiceConnection` for each connection to a project
 * document, so the rules can be tested with plain objects.
 */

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

type Peer = {
  id: string;
  name: string;
  muted: boolean;
  userId: string;
  connection: VoiceConnection;
};

type ConnectionState = {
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
};

/** A bucket that fills at a steady speed up to a limit; a message takes from it, and finds it empty when too fast. */
class Bucket {
  private tokens: number;
  private last: number;
  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
    now: number,
  ) {
    this.tokens = capacity;
    this.last = now;
  }
  take(cost: number, now: number): boolean {
    const elapsed = Math.max(0, now - this.last);
    this.tokens = Math.min(
      this.capacity,
      this.tokens + (elapsed / 1000) * this.perSecond,
    );
    this.last = now;
    if (this.tokens < cost) return false;
    this.tokens -= cost;
    return true;
  }
}

export type VoiceRelay = {
  /** A connection to a project document was made. Closes it when it may not be used for voice. */
  opened: (connection: VoiceConnection, documentName: string) => void;
  /** A message arrived from a connection (a stateless message to a project document). */
  handle: (
    connection: VoiceConnection,
    documentName: string,
    payload: string,
  ) => Promise<void>;
  /** How many people are in the call of this document now. */
  size: (documentName: string) => number;
};

export function createVoiceRelay(options: VoiceRelayOptions): VoiceRelay {
  const { logger } = options;
  const maxPeople = options.maxPeople ?? VOICE_DEFAULT_MAX_PEOPLE;
  const now = options.now ?? Date.now;
  const newId = options.newId ?? randomUUID;
  const setTimer =
    options.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
  const clearTimer =
    options.clearTimer ??
    ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));

  /** The people in each call, by document name, in the order they joined. */
  const calls = new Map<string, Map<string, Peer>>();
  const states = new WeakMap<VoiceConnection, ConnectionState>();
  /** The open voice connections of each person, by "project person". */
  const sockets = new Map<string, Set<VoiceConnection>>();
  const socketKey = (c: VoiceConnection) =>
    `${c.context.projectId}\u0000${c.context.userId ?? ""}`;

  const encode = (message: VoiceServerMessage) => JSON.stringify(message);
  const toPeer = (p: Peer): VoicePeer => ({
    id: p.id,
    name: p.name,
    muted: p.muted,
  });

  function sendTo(connection: VoiceConnection, message: VoiceServerMessage) {
    try {
      connection.send(encode(message));
    } catch (error) {
      // A connection that is closing cannot be written to; its own close handler cleans up
      logger.warn(
        `voice: could not send to a connection (${error instanceof Error ? error.message : "unknown"})`,
      );
    }
  }

  function refuse(connection: VoiceConnection, reason: VoiceRefusalReason) {
    sendTo(connection, { t: "voice/refused", reason });
  }

  function startJoinTimer(connection: VoiceConnection, state: ConnectionState) {
    clearJoinTimer(state);
    state.joinTimer = setTimer(() => {
      state.joinTimer = null;
      if (state.closed || state.peerId !== null) return;
      connection.close(
        VOICE_CLOSE_NOT_ALLOWED,
        "No voice join arrived in time",
      );
    }, VOICE_JOIN_TIMEOUT_MS);
  }

  function clearJoinTimer(state: ConnectionState) {
    if (state.joinTimer !== null) clearTimer(state.joinTimer);
    state.joinTimer = null;
  }

  /** Takes a person out of their call and tells the others. */
  function removePeer(state: ConnectionState) {
    const id = state.peerId;
    state.peerId = null;
    if (id === null) return;
    const call = calls.get(state.documentName);
    if (!call) return;
    call.delete(id);
    if (call.size === 0) calls.delete(state.documentName);
    for (const other of call.values()) {
      sendTo(other.connection, { t: "voice/peer-left", id });
    }
  }

  function onClosed(connection: VoiceConnection, state: ConnectionState) {
    state.closed = true;
    clearJoinTimer(state);
    removePeer(state);
    const key = socketKey(connection);
    const open = sockets.get(key);
    open?.delete(connection);
    if (open && open.size === 0) sockets.delete(key);
  }

  function countDrop(
    connection: VoiceConnection,
    state: ConnectionState,
    why: string,
  ) {
    state.drops += 1;
    // At most one log line a minute for each connection, and never what was sent
    if (now() - state.lastLoggedAt >= 60_000) {
      state.lastLoggedAt = now();
      logger.warn(
        `voice: dropped a message (${why}); ${state.drops} dropped on this connection so far`,
      );
    }
    if (!state.told && why === "too fast") {
      state.told = true;
      refuse(connection, "too-many-messages");
    }
    if (state.drops >= VOICE_MAX_DROPS) {
      logger.warn(
        "voice: closing a connection that sent too many bad messages",
      );
      connection.close(VOICE_CLOSE_TOO_MANY, "Too many voice messages");
    }
  }

  function admit(
    connection: VoiceConnection,
    state: ConnectionState,
    name: string,
  ) {
    const userId = connection.context.userId!;
    // Again, after the wait for the membership check
    if (state.closed) return;
    if (state.peerId !== null) {
      // Joined already: answer with the same list again, nothing changes
      const call = calls.get(state.documentName);
      const me = call?.get(state.peerId);
      if (call && me) {
        sendTo(connection, {
          t: "voice/joined",
          you: me.id,
          max: maxPeople,
          peers: [...call.values()].filter((p) => p !== me).map(toPeer),
        });
      }
      return;
    }
    const call = calls.get(state.documentName) ?? new Map<string, Peer>();
    if ([...call.values()].some((p) => p.userId === userId)) {
      refuse(connection, "already-in-call");
      return;
    }
    if (call.size >= maxPeople) {
      refuse(connection, "full");
      return;
    }
    const peer: Peer = {
      id: newId(),
      name,
      muted: false,
      userId,
      connection,
    };
    const before = [...call.values()];
    call.set(peer.id, peer);
    calls.set(state.documentName, call);
    state.peerId = peer.id;
    clearJoinTimer(state);
    sendTo(connection, {
      t: "voice/joined",
      you: peer.id,
      max: maxPeople,
      peers: before.map(toPeer),
    });
    for (const other of before) {
      sendTo(other.connection, { t: "voice/peer-joined", peer: toPeer(peer) });
    }
  }

  return {
    opened(connection, documentName) {
      const parsed = parseDocumentName(documentName);
      // Project documents are for voice only for now, and voice needs an account
      if (parsed?.kind !== "project" || !connection.context.userId) {
        connection.close(VOICE_CLOSE_NOT_ALLOWED, "Not allowed");
        return;
      }
      const key = socketKey(connection);
      const open = sockets.get(key) ?? new Set<VoiceConnection>();
      if (open.size >= VOICE_MAX_SOCKETS_PER_USER) {
        logger.warn("voice: a person holds too many voice connections");
        connection.close(VOICE_CLOSE_TOO_MANY, "Too many voice connections");
        return;
      }
      open.add(connection);
      sockets.set(key, open);
      const t = now();
      const state: ConnectionState = {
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
      };
      states.set(connection, state);
      connection.onClose(() => onClosed(connection, state));
      startJoinTimer(connection, state);
    },

    async handle(connection, documentName, payload) {
      const state = states.get(connection);
      // Not a voice connection we opened (a scene document, or one that was refused): nothing to do
      if (!state || state.closed || state.documentName !== documentName) {
        if (!state) refuse(connection, "not-allowed");
        return;
      }
      const t = now();
      const bytes = Buffer.byteLength(payload);
      if (bytes > VOICE_MAX_MESSAGE_BYTES) {
        countDrop(connection, state, "too big");
        return;
      }
      if (!state.messages.take(1, t) || !state.bytes.take(bytes, t)) {
        countDrop(connection, state, "too fast");
        return;
      }
      state.told = false;
      const parsed = parseVoiceClientMessage(payload);
      if (!parsed.ok) {
        countDrop(connection, state, "not a voice message");
        return;
      }
      const message = parsed.message;

      if (message.t === "voice/join") {
        if (state.joining) return;
        state.joining = true;
        try {
          if (options.members) {
            let current: LinkRole | null;
            try {
              current = await options.members.roleOf(
                connection.context.projectId,
                connection.context.userId!,
              );
            } catch (error) {
              logger.error(
                `voice: could not check membership (${error instanceof Error ? error.message : String(error)})`,
              );
              refuse(connection, "not-allowed");
              return;
            }
            if (!current) {
              logger.warn("voice: a person who is not a member tried to join");
              refuse(connection, "not-allowed");
              connection.close(VOICE_CLOSE_NOT_ALLOWED, "Not allowed");
              return;
            }
          }
          admit(connection, state, message.name);
        } finally {
          state.joining = false;
        }
        return;
      }

      // Everything else needs a place in the call
      const call = calls.get(state.documentName);
      const me = state.peerId ? call?.get(state.peerId) : undefined;
      if (!call || !me) {
        countDrop(connection, state, "not in the call");
        return;
      }

      if (message.t === "voice/leave") {
        removePeer(state);
        startJoinTimer(connection, state);
        return;
      }
      if (message.t === "voice/mute") {
        me.muted = message.muted;
        for (const other of call.values()) {
          if (other !== me) {
            sendTo(other.connection, {
              t: "voice/mute",
              from: me.id,
              muted: message.muted,
            });
          }
        }
        return;
      }
      // voice/signal: to one person of this call, never to the sender, and `from` is ours
      const target = call.get(message.to);
      if (!target || target === me) {
        countDrop(connection, state, "no such person in the call");
        return;
      }
      sendTo(target.connection, {
        t: "voice/signal",
        from: me.id,
        data: message.data,
      });
    },

    size(documentName) {
      return calls.get(documentName)?.size ?? 0;
    },
  };
}
