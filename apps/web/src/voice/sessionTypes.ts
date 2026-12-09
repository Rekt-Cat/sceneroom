import type { TokenSource } from "@/collab/tokenSource";
import type { PeerLink, PeerLinkOptions } from "./peerLink";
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
