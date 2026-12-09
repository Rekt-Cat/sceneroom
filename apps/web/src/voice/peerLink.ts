import type { VoiceSignalData } from "@sceneroom/shared";
import type { LinkState } from "./voiceEngine";
import { MAX_QUEUED_CANDIDATES } from "./mesh";
import { createHealth, type Health, type Timers } from "./linkHealth";

/** The parts of RTCPeerConnection used here, so tests can use a fake. */
export type PeerConnectionLike = Pick<
  RTCPeerConnection,
  | "addTrack"
  | "createOffer"
  | "createAnswer"
  | "setLocalDescription"
  | "setRemoteDescription"
  | "addIceCandidate"
  | "close"
  | "localDescription"
  | "remoteDescription"
  | "connectionState"
> & {
  onicecandidate:
    ((event: { candidate: RTCIceCandidate | null }) => void) | null;
  ontrack: ((event: { streams: readonly MediaStream[] }) => void) | null;
  onconnectionstatechange: (() => void) | null;
};

export type PeerLinkOptions = {
  /** Only the later joiner offers (see mesh.ts). */
  offerer: boolean;
  localStream: MediaStream;
  createConnection: () => PeerConnectionLike;
  send: (data: VoiceSignalData) => void;
  onState: (state: LinkState) => void;
  onRemoteStream: (stream: MediaStream) => void;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

export type PeerLink = {
  /** Starts the link. Only the offerer sends something. */
  start: () => void;
  handleSignal: (data: VoiceSignalData) => void;
  /** Closes the link and stops every timer. Safe to call many times. */
  close: () => void;
};

type Negotiation = {
  sendOffer: (iceRestart: boolean) => Promise<void>;
  handleSignal: (data: VoiceSignalData) => void;
  forgetQueue: () => void;
};

/** The setup messages (offer, answer, network addresses) for one link. */
function createNegotiation(
  options: PeerLinkOptions,
  pc: PeerConnectionLike,
  health: Health,
): Negotiation {
  let queued: RTCIceCandidateInit[] = [];
  /** The offerer has sent an offer and not yet had the answer: addresses that arrive now belong to the new offer. */
  let waitingForAnswer = false;

  async function sendOffer(iceRestart: boolean) {
    try {
      waitingForAnswer = true;
      await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
      const sdp = pc.localDescription?.sdp;
      if (!health.isClosed() && sdp)
        options.send({ kind: "description", type: "offer", sdp });
    } catch (error) {
      console.warn("Voice: could not make an offer:", error);
      health.troubled();
    }
  }

  /** One address the browser cannot use is normal (the others may work); it never ends the link. */
  async function addCandidate(init: RTCIceCandidateInit) {
    try {
      await pc.addIceCandidate(init);
    } catch (error) {
      console.warn("Voice: a network address was refused:", error);
    }
  }

  async function flushCandidates() {
    const todo = queued;
    queued = [];
    for (const candidate of todo) await addCandidate(candidate);
  }

  async function handleCandidate(
    data: VoiceSignalData & { kind: "candidate" },
  ) {
    const init: RTCIceCandidateInit = {
      candidate: data.candidate,
      sdpMid: data.sdpMid,
      sdpMLineIndex: data.sdpMLineIndex,
    };
    if (!pc.remoteDescription || waitingForAnswer) {
      if (queued.length < MAX_QUEUED_CANDIDATES) queued.push(init);
      return;
    }
    await addCandidate(init);
  }

  async function handleOffer(sdp: string) {
    health.offerReceived();
    await pc.setRemoteDescription({ type: "offer", sdp });
    await flushCandidates();
    await pc.setLocalDescription(await pc.createAnswer());
    const answer = pc.localDescription?.sdp;
    if (!health.isClosed() && answer)
      options.send({ kind: "description", type: "answer", sdp: answer });
  }

  async function handle(data: VoiceSignalData) {
    if (data.kind === "candidate") return handleCandidate(data);
    // Only the later joiner offers: an offer sent to the offerer is not expected, nor an answer to the other side
    if (data.type === "offer") {
      if (!options.offerer) await handleOffer(data.sdp);
    } else if (options.offerer) {
      await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
      waitingForAnswer = false;
      await flushCandidates();
    }
  }

  return {
    sendOffer,
    forgetQueue: () => {
      queued = [];
    },
    handleSignal(data) {
      if (health.isClosed()) return;
      handle(data).catch((error: unknown) => {
        console.warn("Voice: could not use a setup message:", error);
        health.troubled();
      });
    },
  };
}

/** One audio link to one other person. Only audio is added, so the setup text never contains video. */
export function createPeerLink(options: PeerLinkOptions): PeerLink {
  const timers: Timers = {
    setTimer: options.setTimer ?? ((cb, ms) => setTimeout(cb, ms)),
    clearTimer:
      options.clearTimer ??
      ((h) => clearTimeout(h as ReturnType<typeof setTimeout>)),
  };
  const pc = options.createConnection();
  const health = createHealth(
    options,
    pc,
    timers,
    () => void negotiation.sendOffer(true),
  );
  const negotiation = createNegotiation(options, pc, health);

  for (const track of options.localStream.getAudioTracks()) {
    pc.addTrack(track, options.localStream);
  }
  pc.onicecandidate = (event) => {
    const c = event.candidate;
    // An empty address (some browsers send one when gathering ends) is not a message to pass on
    if (health.isClosed() || !c || c.candidate === "") return;
    options.send({
      kind: "candidate",
      candidate: c.candidate,
      sdpMid: c.sdpMid,
      sdpMLineIndex: c.sdpMLineIndex,
    });
  };
  pc.ontrack = (event) => {
    const stream = event.streams[0];
    if (!health.isClosed() && stream) options.onRemoteStream(stream);
  };
  pc.onconnectionstatechange = () => {
    if (health.isClosed()) return;
    if (pc.connectionState === "connected") health.connected();
    else if (
      pc.connectionState === "failed" ||
      pc.connectionState === "disconnected"
    )
      health.troubled();
  };

  return {
    start() {
      if (health.isClosed()) return;
      health.watch();
      if (options.offerer) void negotiation.sendOffer(false);
    },
    handleSignal: negotiation.handleSignal,
    close() {
      if (health.isClosed()) return;
      health.close();
      negotiation.forgetQueue();
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
    },
  };
}
