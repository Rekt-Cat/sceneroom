import type { VoiceSignalData } from "@sceneroom/shared";
import type { LinkState } from "./voiceEngine";
import { LINK_TIMEOUT_MS, MAX_QUEUED_CANDIDATES, restartDelay } from "./mesh";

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

/** One audio link to one other person. Only audio is added, so the setup text never contains video. */
export function createPeerLink(options: PeerLinkOptions): PeerLink {
  const setTimer = options.setTimer ?? ((cb, ms) => setTimeout(cb, ms));
  const clearTimer =
    options.clearTimer ??
    ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const pc = options.createConnection();
  let closed = false;
  let state: LinkState = "connecting";
  let attempt = 0;
  let timer: unknown = null;
  let queued: RTCIceCandidateInit[] = [];
  /** The offerer has sent an offer and not yet had the answer: addresses that arrive now belong to the new offer. */
  let waitingForAnswer = false;

  const setState = (next: LinkState) => {
    if (closed || state === next || state === "failed") return;
    state = next;
    options.onState(next);
  };
  const stopTimer = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };
  /** The link is lost. The offerer closes the connection (it has no more tries); the other side leaves it for `close`. */
  const failNow = (closeConnection: boolean) => {
    stopTimer();
    setState("failed");
    if (closeConnection) pc.close();
  };
  const watch = () => {
    stopTimer();
    timer = setTimer(() => {
      timer = null;
      if (closed || state === "connected") return;
      if (options.offerer) troubled();
      else failNow(false);
    }, LINK_TIMEOUT_MS);
  };
  /** Something is wrong with the link: the offerer tries again a little later (twice), the other side waits for that. */
  const troubled = () => {
    if (closed || state === "failed") return;
    if (!options.offerer) {
      // The connection stays open: the offerer's restart arrives on it. Give up only after the usual time.
      if (timer === null) {
        setState("connecting");
        watch();
      }
      return;
    }
    const wait = restartDelay(attempt);
    if (wait === null) {
      failNow(true);
      return;
    }
    attempt += 1;
    stopTimer();
    timer = setTimer(() => {
      timer = null;
      if (closed) return;
      setState("connecting");
      watch();
      void sendOffer(true);
    }, wait);
  };

  async function sendOffer(iceRestart: boolean) {
    try {
      waitingForAnswer = true;
      await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
      const sdp = pc.localDescription?.sdp;
      if (!closed && sdp)
        options.send({ kind: "description", type: "offer", sdp });
    } catch (error) {
      console.warn("Voice: could not make an offer:", error);
      troubled();
    }
  }

  async function flushCandidates() {
    const todo = queued;
    queued = [];
    for (const candidate of todo) {
      try {
        await pc.addIceCandidate(candidate);
      } catch (error) {
        console.warn("Voice: a network address was refused:", error);
      }
    }
  }

  for (const track of options.localStream.getAudioTracks()) {
    pc.addTrack(track, options.localStream);
  }
  pc.onicecandidate = (event) => {
    const c = event.candidate;
    // An empty address (some browsers send one when gathering ends) is not a message to pass on
    if (closed || !c || c.candidate === "") return;
    options.send({
      kind: "candidate",
      candidate: c.candidate,
      sdpMid: c.sdpMid,
      sdpMLineIndex: c.sdpMLineIndex,
    });
  };
  pc.ontrack = (event) => {
    const stream = event.streams[0];
    if (!closed && stream) options.onRemoteStream(stream);
  };
  pc.onconnectionstatechange = () => {
    if (closed) return;
    if (pc.connectionState === "connected") {
      stopTimer();
      attempt = 0;
      setState("connected");
    } else if (
      pc.connectionState === "failed" ||
      pc.connectionState === "disconnected"
    ) {
      troubled();
    }
  };

  return {
    start() {
      if (closed) return;
      watch();
      if (options.offerer) void sendOffer(false);
    },
    handleSignal(data) {
      if (closed) return;
      void (async () => {
        try {
          if (data.kind === "candidate") {
            const init: RTCIceCandidateInit = {
              candidate: data.candidate,
              sdpMid: data.sdpMid,
              sdpMLineIndex: data.sdpMLineIndex,
            };
            if (!pc.remoteDescription || waitingForAnswer) {
              if (queued.length < MAX_QUEUED_CANDIDATES) queued.push(init);
              return;
            }
            try {
              await pc.addIceCandidate(init);
            } catch (error) {
              // One address the browser cannot use is normal (the others may work); it never ends the link
              console.warn("Voice: a network address was refused:", error);
            }
            return;
          }
          if (data.type === "offer") {
            // Only the later joiner offers; an offer sent to it is not expected
            if (options.offerer) return;
            await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
            await flushCandidates();
            await pc.setLocalDescription(await pc.createAnswer());
            const sdp = pc.localDescription?.sdp;
            if (!closed && sdp)
              options.send({ kind: "description", type: "answer", sdp });
            return;
          }
          if (!options.offerer) return;
          await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
          waitingForAnswer = false;
          await flushCandidates();
        } catch (error) {
          console.warn("Voice: could not use a setup message:", error);
          troubled();
        }
      })();
    },
    close() {
      if (closed) return;
      closed = true;
      stopTimer();
      queued = [];
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
    },
  };
}
