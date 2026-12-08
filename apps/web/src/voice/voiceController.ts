import type { TokenSource } from "@/collab/tokenSource";
import { parseStunUrls } from "./voiceConfig";
import { voiceUnavailableReason } from "./micErrors";
import { createPeerLink, type PeerConnectionLike } from "./peerLink";
import { createMeshEngine, type VoiceTarget } from "./voiceSession";
import { levelDbFromBytes } from "./speaking";
import { openVoiceSignal } from "./voiceSignal";
import type { VoiceEngine } from "./voiceEngine";
import { sendVoiceMark } from "@/collab/activePresence";
import { resetVoiceState, setVoiceState } from "./voiceStore";
import { endCallWhenRefused } from "./voiceGuards";

/**
 * The one voice call of this page. `startCollab` sets the target for account sessions and clears it when the online
 * connection stops, which also ends the call. The screen calls `joinVoice` from a click.
 */
let target: VoiceTarget | null = null;
let engine: VoiceEngine | null = null;
let stopWatching: (() => void) | null = null;
/** For the browser tests only (see `voiceDebug`): the microphone stream and the open links of the current call. */
let debugMic: MediaStream | null = null;
const debugConnections = new Set<RTCPeerConnection>();

function realEngine(): VoiceEngine {
  const network = parseStunUrls(process.env.NEXT_PUBLIC_VOICE_STUN_URLS);
  if (network.problem) console.warn(network.problem);
  return createMeshEngine({
    getTarget: () => target,
    unavailableReason: () =>
      voiceUnavailableReason({
        isSecureContext: window.isSecureContext,
        hasGetUserMedia: Boolean(navigator.mediaDevices?.getUserMedia),
        hasPeerConnection: typeof RTCPeerConnection !== "undefined",
      }),
    getMicrophone: async (constraints) => {
      debugMic = await navigator.mediaDevices.getUserMedia(constraints);
      return debugMic;
    },
    openSignal: openVoiceSignal,
    createLink: (options) =>
      createPeerLink({
        ...options,
        createConnection: () => {
          const connection = new RTCPeerConnection({
            iceServers: network.stunUrls.length
              ? [{ urls: network.stunUrls }]
              : [],
          });
          debugConnections.add(connection);
          return connection as unknown as PeerConnectionLike;
        },
      }),
    playRemote: (stream, onBlocked) => {
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.srcObject = stream;
      audio.dataset.voiceRemote = "true";
      document.body.appendChild(audio);
      const play = () => {
        audio.play().catch(() => onBlocked());
      };
      play();
      return {
        resume: play,
        stop: () => {
          audio.pause();
          audio.srcObject = null;
          audio.remove();
        },
      };
    },
    createMeter: (stream) => {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const bytes = new Uint8Array(analyser.fftSize);
      return {
        read: () => {
          analyser.getByteTimeDomainData(bytes);
          return levelDbFromBytes(bytes);
        },
        stop: () => {
          void context.close();
        },
      };
    },
  });
}

function currentEngine(): VoiceEngine {
  if (!engine) {
    engine = realEngine();
    stopWatching = engine.subscribe((state) => {
      setVoiceState(state);
      // Tell the others in the project's people list that this person is in the call, and whether they are speaking
      sendVoiceMark(
        state.phase === "in-call" && state.you
          ? { id: state.you, speaking: state.speaking }
          : null,
      );
    });
  }
  return engine;
}

/** The online connection of an account session is up: voice may be used for this project. */
export function setVoiceTarget(next: {
  url: string;
  projectId: string;
  token: TokenSource;
}): void {
  if (target && target.projectId !== next.projectId) leaveVoice();
  target = next;
}

/** The online connection stopped: the call ends and voice is not offered. */
export function clearVoiceTarget(): void {
  leaveVoice();
  target = null;
}

/** Call from the click on "Join voice": the microphone is opened inside it. */
export function joinVoice(name: string): void {
  void currentEngine().join(name);
}

export function leaveVoice(): void {
  engine?.leave();
  // The links are closed now; the test hook must not keep them for the life of the page
  debugConnections.clear();
}

export function setVoiceMuted(muted: boolean): void {
  engine?.setMuted(muted);
}

export function resumeVoiceSound(): void {
  engine?.resumeSound();
}

/** Ends the call and forgets the engine (tests, and when the page is left). */
export function resetVoice(): void {
  engine?.leave();
  stopWatching?.();
  stopWatching = null;
  engine = null;
  resetVoiceState();
}

/** What the browser tests may ask about the call: the microphone's tracks and what the links received. */
export type VoiceDebug = {
  tracks: { live: number; ended: number; enabled: number };
  /** Sums over the audio the links received. */
  received: { bytes: number; energy: number; links: number };
};

export async function voiceDebug(): Promise<VoiceDebug> {
  const tracks = debugMic?.getAudioTracks() ?? [];
  const received = { bytes: 0, energy: 0, links: 0 };
  for (const connection of [...debugConnections]) {
    if (connection.connectionState === "closed") {
      debugConnections.delete(connection);
      continue;
    }
    received.links += 1;
    const stats = await connection.getStats();
    stats.forEach((report: Record<string, unknown>) => {
      if (report.type === "inbound-rtp" && report.kind === "audio") {
        received.bytes += Number(report.bytesReceived ?? 0);
        received.energy += Number(report.totalAudioEnergy ?? 0);
      }
    });
  }
  return {
    tracks: {
      live: tracks.filter((t) => t.readyState === "live").length,
      ended: tracks.filter((t) => t.readyState === "ended").length,
      enabled: tracks.filter((t) => t.enabled).length,
    },
    received,
  };
}

// Closing the tab or leaving the page must never leave the microphone on
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => leaveVoice());
  endCallWhenRefused(leaveVoice);
}
