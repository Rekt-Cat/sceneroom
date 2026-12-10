import type { VoiceServerMessage, VoiceSignalData } from "@sceneroom/shared";
import { describeMicError } from "./micErrors";
import {
  addPerson,
  failedLinkNotice,
  newPerson,
  peersToOffer,
  removePerson,
  updatePerson,
} from "./mesh";
import type { PeerLink } from "./peerLink";
import { SPEAKING_POLL_MS, createSpeakingDetector } from "./speaking";
import {
  INITIAL_VOICE_STATE,
  type LinkState,
  type VoiceState,
} from "./voiceEngine";
import type { SessionDeps } from "./sessionTypes";

export function createStateStore() {
  let state: VoiceState = INITIAL_VOICE_STATE;
  const listeners = new Set<(s: VoiceState) => void>();
  return {
    get: () => state,
    set(change: Partial<VoiceState>) {
      state = { ...state, ...change };
      for (const listener of [...listeners]) listener(state);
    },
    subscribe(listener: (s: VoiceState) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
export type Store = ReturnType<typeof createStateStore>;

/** The links and the sounds of the other people in the call, one of each per person. */
export function createPeerLinks(
  deps: SessionDeps,
  store: Store,
  send: (to: string, data: VoiceSignalData) => void,
) {
  const links = new Map<string, PeerLink>();
  const sounds = new Map<string, { stop: () => void; resume: () => void }>();

  function onLinkState(peerId: string, link: LinkState) {
    const { people } = store.get();
    const person = people.find((p) => p.id === peerId);
    store.set({
      people: updatePerson(people, peerId, { link }),
      ...(link === "failed" && person
        ? { notice: failedLinkNotice(person.name) }
        : {}),
    });
  }

  return {
    start(peerId: string, offerer: boolean, localStream: MediaStream) {
      // A second `joined` for the same person must not leave the first connection open
      links.get(peerId)?.close();
      const link = deps.createLink({
        offerer,
        localStream,
        send: (data) => send(peerId, data),
        onState: (state) => onLinkState(peerId, state),
        onRemoteStream: (remote) => {
          sounds.get(peerId)?.stop();
          sounds.set(
            peerId,
            deps.playRemote(remote, () => store.set({ soundBlocked: true })),
          );
        },
      });
      links.set(peerId, link);
      link.start();
    },
    drop(id: string) {
      links.get(id)?.close();
      links.delete(id);
      sounds.get(id)?.stop();
      sounds.delete(id);
      store.set({ people: removePerson(store.get().people, id) });
    },
    signal(from: string, data: VoiceSignalData) {
      links.get(from)?.handleSignal(data);
    },
    resumeSound() {
      for (const sound of sounds.values()) sound.resume();
      store.set({ soundBlocked: false });
    },
    closeAll() {
      for (const link of links.values()) link.close();
      links.clear();
      for (const sound of sounds.values()) sound.stop();
      sounds.clear();
    },
  };
}
export type PeerLinks = ReturnType<typeof createPeerLinks>;

/** Updates "I am speaking" from my own microphone level. The returned function stops the polling and frees the meter. */
export function startSpeaking(
  deps: SessionDeps,
  store: Store,
  microphone: MediaStream,
): () => void {
  const now = deps.now ?? Date.now;
  const every = deps.setInterval ?? ((cb, ms) => setInterval(cb, ms));
  const stopEvery =
    deps.clearInterval ??
    ((h) => clearInterval(h as ReturnType<typeof setInterval>));
  const meter = deps.createMeter(microphone);
  const detector = createSpeakingDetector();
  const handle = every(() => {
    const state = store.get();
    const speaking = !state.muted && detector.update(meter.read(), now());
    if (speaking !== state.speaking) store.set({ speaking });
  }, SPEAKING_POLL_MS);
  return () => {
    stopEvery(handle);
    meter.stop();
  };
}

const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

async function openMicrophone(deps: SessionDeps): Promise<MediaStream> {
  try {
    return await deps.getMicrophone(MIC_CONSTRAINTS);
  } catch (error) {
    if (describeMicError(error).retryPlain)
      return await deps.getMicrophone({ audio: true });
    throw error;
  }
}

/** What each message from the server changes. `finish` ends the call; `getStream` is my microphone. */
export function createMessageHandler(
  store: Store,
  peers: PeerLinks,
  finish: (next: Partial<VoiceState>) => void,
  getStream: () => MediaStream | null,
): (message: VoiceServerMessage) => void {
  return (message) => {
    const microphone = getStream();
    switch (message.t) {
      case "voice/joined":
        if (!microphone) return;
        store.set({
          phase: "in-call",
          you: message.you,
          max: message.max,
          people: message.peers.map(newPerson),
        });
        for (const id of peersToOffer(message.peers))
          peers.start(id, true, microphone);
        return;
      case "voice/peer-joined":
        if (store.get().phase !== "in-call" || !microphone) return;
        store.set({
          people: addPerson(store.get().people, newPerson(message.peer)),
        });
        peers.start(message.peer.id, false, microphone);
        return;
      case "voice/peer-left":
        peers.drop(message.id);
        return;
      case "voice/signal":
        peers.signal(message.from, message.data);
        return;
      case "voice/mute":
        store.set({
          people: updatePerson(store.get().people, message.from, {
            muted: message.muted,
          }),
        });
        return;
      case "voice/refused":
        finish({ phase: "ended", notice: refusalText(message.reason) });
        return;
    }
  };
}

/** Calls `onEnd` when the microphone's track ends (a microphone that is unplugged mid-call). */
export function watchMicrophoneEnd(
  microphone: MediaStream,
  onEnd: () => void,
): void {
  for (const track of microphone.getAudioTracks()) track.onended = onEnd;
}

function refusalText(reason: string): string {
  switch (reason) {
    case "full":
      return "The call is full. Try again when someone has left.";
    case "already-in-call":
      return "You are already in this call in another tab or window.";
    case "too-many-messages":
      return "Too many messages were sent, so the call was stopped.";
    default:
      return "You are not allowed to join this call.";
  }
}

/**
 * The microphone for one join attempt, or null: when the attempt is no longer current (left while the browser was asking)
 * the stream is stopped at once, and when the browser refuses `onFailure` gets the sentence for the person.
 */
export async function acquireMicrophone(
  deps: SessionDeps,
  isCurrent: () => boolean,
  onFailure: (notice: string) => void,
): Promise<MediaStream | null> {
  let microphone: MediaStream;
  try {
    microphone = await openMicrophone(deps);
  } catch (error) {
    if (!isCurrent()) return null;
    console.warn("Voice: the microphone could not be opened:", error);
    onFailure(describeMicError(error).message);
    return null;
  }
  if (!isCurrent()) {
    // Left (or restarted) while the browser was asking: do not keep a hot microphone
    microphone.getTracks().forEach((track) => track.stop());
    return null;
  }
  return microphone;
}

/** Switches my microphone on or off without closing it (mute). */
export function setTracksEnabled(
  microphone: MediaStream | null,
  enabled: boolean,
): void {
  microphone?.getAudioTracks().forEach((track) => {
    track.enabled = enabled;
  });
}
