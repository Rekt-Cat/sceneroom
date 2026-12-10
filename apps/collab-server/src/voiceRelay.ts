import { randomUUID } from "node:crypto";
import {
  VOICE_DEFAULT_MAX_PEOPLE,
  VOICE_MAX_MESSAGE_BYTES,
  parseVoiceClientMessage,
  type VoicePeer,
  type VoiceRefusalReason,
  type VoiceServerMessage,
} from "@sceneroom/shared";
import { parseDocumentName } from "./documentName";
import { admitPeer } from "./voiceAdmit";
import { checkMembership } from "./voiceMembership";
import { refuseVoice, sendVoice } from "./voiceSender";
import {
  VOICE_BYTE_BUCKET,
  VOICE_CLOSE_NOT_ALLOWED,
  VOICE_CLOSE_TOO_MANY,
  VOICE_JOIN_CHECK_GAP_MS,
  VOICE_JOIN_TIMEOUT_MS,
  VOICE_MAX_DROPS,
  VOICE_MAX_SOCKETS_PER_USER,
  VOICE_MESSAGE_BUCKET,
  newConnectionState,
  type ConnectionState,
  type Peer,
  type VoiceConnection,
  type VoiceRelayOptions,
} from "./voiceRelayTypes";

// The constants and types used to live here; other files and the tests still import them from this file
export * from "./voiceRelayTypes";

/**
 * The relay of voice calls (docs/backend/VOICE.md). The audio goes directly between browsers; this only passes the small
 * messages they need to find each other (who is in the call, offers, answers, network addresses to try). It keeps the list
 * of people in each call in memory (nothing is saved) and sends every message to exactly one person, or to the others
 * in the call. Every rule is checked here, on the server.
 *
 * It does not know Hocuspocus: `createServer.ts` hands it a small `VoiceConnection` for each connection to a project
 * document, so the rules can be tested with plain objects.
 */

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

  const sendTo = (c: VoiceConnection, m: VoiceServerMessage) =>
    sendVoice(logger, c, m);
  const refuse = (c: VoiceConnection, r: VoiceRefusalReason) =>
    refuseVoice(logger, c, r);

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

  const admit = (
    connection: VoiceConnection,
    state: ConnectionState,
    name: string,
  ) =>
    admitPeer(
      { calls, maxPeople, newId, sendTo, refuse, clearJoinTimer },
      connection,
      state,
      name,
    );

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
      const state = newConnectionState(documentName, now());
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
        // Already in the call: answer with the list again. No database query, so repeating it costs nothing.
        if (state.peerId !== null) {
          admit(connection, state, message.name);
          return;
        }
        // Each check is a database query shared with every connect: a person may ask for one only now and then
        if (
          options.members &&
          t - state.lastCheckAt < VOICE_JOIN_CHECK_GAP_MS
        ) {
          countDrop(connection, state, "too fast");
          return;
        }
        state.lastCheckAt = t;
        state.joining = true;
        try {
          if (options.members) {
            const check = await checkMembership(
              options.members,
              connection.context.projectId,
              connection.context.userId!,
              logger,
            );
            if (check !== "member") {
              refuse(connection, "not-allowed");
              if (check === "removed")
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
