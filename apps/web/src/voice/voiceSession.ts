import type { VoiceServerMessage } from "@sceneroom/shared";
import type { TokenSource } from "@/collab/tokenSource";
import { describeMicError } from "./micErrors";
import {
  addPerson,
  failedLinkNotice,
  newPerson,
  peersToOffer,
  removePerson,
  updatePerson,
} from "./mesh";
import type { PeerLink, PeerLinkOptions } from "./peerLink";
import { SPEAKING_POLL_MS, createSpeakingDetector } from "./speaking";
import {
  INITIAL_VOICE_STATE,
  type VoiceEngine,
  type VoiceState,
} from "./voiceEngine";
import type { VoiceSignal, VoiceSignalOptions } from "./voiceSignal";

export type VoiceTarget = {
  url: string;
  projectId: string;
  token: TokenSource;
};

/** Everything that touches the browser or the network, so the rules below can be tested with fakes. */
export type SessionDeps = {
  getTarget: () => VoiceTarget | null;
  /** Why voice cannot work in this browser, or null. */
  unavailableReason: () => string | null;
  getMicrophone: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  openSignal: (options: VoiceSignalOptions) => VoiceSignal;
  createLink: (options: Omit<PeerLinkOptions, "createConnection">) => PeerLink;
  /** Plays another person's sound. `stop` removes it. */
  playRemote: (
    stream: MediaStream,
    onBlocked: () => void,
  ) => { stop: () => void; resume: () => void };
  /** Measures a stream's level in dB; `stop` frees it. */
  createMeter: (stream: MediaStream) => {
    read: () => number;
    stop: () => void;
  };
  now?: () => number;
  setInterval?: (callback: () => void, ms: number) => unknown;
  clearInterval?: (handle: unknown) => void;
};

const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

/**
 * The call, as a state machine: join (microphone first, then the server), links to everybody, mute, leave. The microphone
 * is opened only inside `join` (the click) and every exit goes through `finish`, which stops every track.
 */
export function createMeshEngine(deps: SessionDeps): VoiceEngine {
  const now = deps.now ?? Date.now;
  const every = deps.setInterval ?? ((cb, ms) => setInterval(cb, ms));
  const stopEvery =
    deps.clearInterval ??
    ((h) => clearInterval(h as ReturnType<typeof setInterval>));

  let state: VoiceState = INITIAL_VOICE_STATE;
  const listeners = new Set<(s: VoiceState) => void>();
  const set = (change: Partial<VoiceState>) => {
    state = { ...state, ...change };
    for (const listener of [...listeners]) listener(state);
  };

  let stream: MediaStream | null = null;
  let signal: VoiceSignal | null = null;
  let meter: { read: () => number; stop: () => void } | null = null;
  let pollHandle: unknown = null;
  const links = new Map<string, PeerLink>();
  const sounds = new Map<string, { stop: () => void; resume: () => void }>();
  /** Bumped by every join and every finish, so a late answer from an old attempt is ignored. */
  let generation = 0;

  /** Stops everything the call holds. Safe to call many times. */
  function finish(next: Partial<VoiceState>) {
    generation += 1;
    if (pollHandle !== null) stopEvery(pollHandle);
    pollHandle = null;
    meter?.stop();
    meter = null;
    for (const link of links.values()) link.close();
    links.clear();
    for (const sound of sounds.values()) sound.stop();
    sounds.clear();
    const s = signal;
    signal = null;
    s?.close();
    const m = stream;
    stream = null;
    m?.getTracks().forEach((track) => track.stop());
    set({ ...INITIAL_VOICE_STATE, ...next });
  }

  function startLink(peerId: string, offerer: boolean) {
    // A second `joined` for the same person must not leave the first connection open
    links.get(peerId)?.close();
    const link = deps.createLink({
      offerer,
      localStream: stream!,
      send: (data) => signal?.send({ t: "voice/signal", to: peerId, data }),
      onState: (link) => {
        const person = state.people.find((p) => p.id === peerId);
        set({
          people: updatePerson(state.people, peerId, { link }),
          ...(link === "failed" && person
            ? { notice: failedLinkNotice(person.name) }
            : {}),
        });
      },
      onRemoteStream: (remote) => {
        sounds.get(peerId)?.stop();
        sounds.set(
          peerId,
          deps.playRemote(remote, () => set({ soundBlocked: true })),
        );
      },
    });
    links.set(peerId, link);
    link.start();
  }

  function dropPeer(id: string) {
    links.get(id)?.close();
    links.delete(id);
    sounds.get(id)?.stop();
    sounds.delete(id);
    set({ people: removePerson(state.people, id) });
  }

  function onMessage(message: VoiceServerMessage) {
    switch (message.t) {
      case "voice/joined": {
        set({
          phase: "in-call",
          you: message.you,
          max: message.max,
          people: message.peers.map(newPerson),
        });
        for (const id of peersToOffer(message.peers)) startLink(id, true);
        return;
      }
      case "voice/peer-joined":
        if (state.phase !== "in-call") return;
        set({ people: addPerson(state.people, newPerson(message.peer)) });
        startLink(message.peer.id, false);
        return;
      case "voice/peer-left":
        dropPeer(message.id);
        return;
      case "voice/signal":
        links.get(message.from)?.handleSignal(message.data);
        return;
      case "voice/mute":
        set({
          people: updatePerson(state.people, message.from, {
            muted: message.muted,
          }),
        });
        return;
      case "voice/refused":
        finish({ phase: "ended", notice: refusalText(message.reason) });
        return;
    }
  }

  async function openMicrophone(): Promise<MediaStream> {
    try {
      return await deps.getMicrophone(MIC_CONSTRAINTS);
    } catch (error) {
      if (describeMicError(error).retryPlain)
        return await deps.getMicrophone({ audio: true });
      throw error;
    }
  }

  return {
    async join(name) {
      if (state.phase === "joining" || state.phase === "in-call") return;
      const unavailable = deps.unavailableReason();
      const target = deps.getTarget();
      if (unavailable || !target) {
        set({
          ...INITIAL_VOICE_STATE,
          phase: "ended",
          notice:
            unavailable ?? "Voice is only for online projects with an account.",
        });
        return;
      }
      generation += 1;
      const mine = generation;
      set({ ...INITIAL_VOICE_STATE, phase: "joining" });
      let microphone: MediaStream;
      try {
        microphone = await openMicrophone();
      } catch (error) {
        if (mine !== generation) return;
        console.warn("Voice: the microphone could not be opened:", error);
        finish({ phase: "ended", notice: describeMicError(error).message });
        return;
      }
      if (mine !== generation) {
        // Left (or restarted) while the browser was asking: do not keep a hot microphone
        microphone.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = microphone;
      // A microphone that is unplugged mid-call ends its track
      for (const track of microphone.getAudioTracks()) {
        track.onended = () => {
          if (mine === generation)
            finish({
              phase: "ended",
              notice: "The microphone stopped working. The call ended.",
            });
        };
      }
      meter = deps.createMeter(microphone);
      const detector = createSpeakingDetector();
      pollHandle = every(() => {
        if (!meter) return;
        const speaking = !state.muted && detector.update(meter.read(), now());
        if (speaking !== state.speaking) set({ speaking });
      }, SPEAKING_POLL_MS);
      signal = deps.openSignal({
        url: target.url,
        projectId: target.projectId,
        token: target.token,
        onReady: () => {
          if (mine === generation) signal?.send({ t: "voice/join", name });
        },
        onMessage: (message) => {
          if (mine === generation) onMessage(message);
        },
        onLost: () => {
          if (mine === generation)
            finish({
              phase: "ended",
              notice:
                "The voice connection was lost. The call ended. Press Join voice to come back.",
            });
        },
      });
    },

    leave() {
      if (state.phase === "off") return;
      signal?.send({ t: "voice/leave" });
      finish({});
    },

    setMuted(muted) {
      if (state.phase !== "in-call") return;
      // Muting only switches the track off: no new negotiation, and the link stays up
      stream?.getAudioTracks().forEach((track) => {
        track.enabled = !muted;
      });
      set({ muted, ...(muted ? { speaking: false } : {}) });
      signal?.send({ t: "voice/mute", muted });
    },

    resumeSound() {
      for (const sound of sounds.values()) sound.resume();
      set({ soundBlocked: false });
    },

    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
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
