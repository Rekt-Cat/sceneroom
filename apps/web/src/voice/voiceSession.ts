import {
  createMessageHandler,
  createPeerLinks,
  createStateStore,
  acquireMicrophone,
  setTracksEnabled,
  startSpeaking,
  watchMicrophoneEnd,
} from "./sessionParts";
import {
  INITIAL_VOICE_STATE,
  type VoiceEngine,
  type VoiceState,
} from "./voiceEngine";
import type { SessionDeps } from "./sessionTypes";
import type { VoiceSignal } from "./voiceSignal";

export type { SessionDeps, VoiceTarget } from "./sessionTypes";

const MIC_STOPPED_NOTICE = "The microphone stopped working. The call ended.";
const LOST_NOTICE =
  "The voice connection was lost. The call ended. Press Join voice to come back.";
const ONLY_ONLINE_NOTICE = "Voice is only for online projects with an account.";

/**
 * The call, as a state machine: join (microphone first, then the server), links to everybody, mute, leave. The microphone
 * is opened only inside `join` (the click) and every exit goes through `finish`, which stops every track.
 */
export function createMeshEngine(deps: SessionDeps): VoiceEngine {
  const store = createStateStore();
  let stream: MediaStream | null = null;
  let signal: VoiceSignal | null = null;
  let stopSpeaking: (() => void) | null = null;
  /** Bumped by every join and every finish, so a late answer from an old attempt is ignored. */
  let generation = 0;
  const peers = createPeerLinks(deps, store, (to, data) =>
    signal?.send({ t: "voice/signal", to, data }),
  );

  /** Stops everything the call holds. Safe to call many times. */
  function finish(next: Partial<VoiceState>) {
    generation += 1;
    stopSpeaking?.();
    stopSpeaking = null;
    peers.closeAll();
    const [oldSignal, oldStream] = [signal, stream];
    signal = stream = null;
    oldSignal?.close();
    oldStream?.getTracks().forEach((track) => track.stop());
    store.set({ ...INITIAL_VOICE_STATE, ...next });
  }

  const onMessage = createMessageHandler(store, peers, finish, () => stream);

  /** Runs `action` only if attempt `mine` is still the current one. */
  const ifCurrent = (mine: number, action: () => void) => () => {
    if (mine === generation) action();
  };

  async function join(name: string) {
    const { phase } = store.get();
    if (phase === "joining" || phase === "in-call") return;
    const target = deps.getTarget();
    const unavailable = deps.unavailableReason();
    if (unavailable || !target) {
      const notice = unavailable ?? ONLY_ONLINE_NOTICE;
      store.set({ ...INITIAL_VOICE_STATE, phase: "ended", notice });
      return;
    }
    generation += 1;
    const mine = generation;
    store.set({ ...INITIAL_VOICE_STATE, phase: "joining" });
    const microphone = await acquireMicrophone(
      deps,
      () => mine === generation,
      (notice) => finish({ phase: "ended", notice }),
    );
    if (!microphone) return;
    stream = microphone;
    watchMicrophoneEnd(
      microphone,
      ifCurrent(mine, () =>
        finish({ phase: "ended", notice: MIC_STOPPED_NOTICE }),
      ),
    );
    stopSpeaking = startSpeaking(deps, store, microphone);
    signal = deps.openSignal({
      url: target.url,
      projectId: target.projectId,
      token: target.token,
      onReady: ifCurrent(mine, () => signal?.send({ t: "voice/join", name })),
      onMessage: (message) => ifCurrent(mine, () => onMessage(message))(),
      onLost: ifCurrent(mine, () =>
        finish({ phase: "ended", notice: LOST_NOTICE }),
      ),
    });
  }

  return {
    join,
    leave() {
      if (store.get().phase === "off") return;
      signal?.send({ t: "voice/leave" });
      finish({});
    },
    setMuted(muted) {
      if (store.get().phase !== "in-call") return;
      // Muting only switches the track off: no new negotiation, and the link stays up
      setTracksEnabled(stream, !muted);
      store.set({ muted, ...(muted ? { speaking: false } : {}) });
      signal?.send({ t: "voice/mute", muted });
    },
    resumeSound: peers.resumeSound,
    getState: store.get,
    subscribe: store.subscribe,
  };
}
