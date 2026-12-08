import type {
  VoicePeer,
  VoiceRefusalReason,
  VoiceServerMessage,
} from "@sceneroom/shared";
import type { ConnectionState, Peer, VoiceConnection } from "./voiceRelayTypes";

export const toPeer = (p: Peer): VoicePeer => ({
  id: p.id,
  name: p.name,
  muted: p.muted,
});

/** What `admitPeer` needs from the relay: the calls and the small helpers it already has. */
export type AdmitContext = {
  calls: Map<string, Map<string, Peer>>;
  maxPeople: number;
  newId: () => string;
  sendTo: (connection: VoiceConnection, message: VoiceServerMessage) => void;
  refuse: (connection: VoiceConnection, reason: VoiceRefusalReason) => void;
  clearJoinTimer: (state: ConnectionState) => void;
};

/** Puts a person into the call of their document (after the membership check), or says why not. */
export function admitPeer(
  ctx: AdmitContext,
  connection: VoiceConnection,
  state: ConnectionState,
  name: string,
): void {
  const { calls, maxPeople, sendTo, refuse } = ctx;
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
    id: ctx.newId(),
    name,
    muted: false,
    userId,
    connection,
  };
  const before = [...call.values()];
  call.set(peer.id, peer);
  calls.set(state.documentName, call);
  state.peerId = peer.id;
  ctx.clearJoinTimer(state);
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
