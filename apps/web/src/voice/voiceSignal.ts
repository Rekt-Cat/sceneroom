import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import {
  parseVoiceServerMessage,
  type VoiceClientMessage,
  type VoiceServerMessage,
} from "@sceneroom/shared";
import type { TokenSource } from "@/collab/tokenSource";

/**
 * The connection that carries the call's small setup messages: its own connection to the project document, opened only
 * when someone presses Join. Nothing is written to that document. Unlike the editor's connection it never reconnects by
 * itself: when it is lost the call ends (a half-working call with stale people is worse than pressing Join again).
 */
export type VoiceSignal = {
  send: (message: VoiceClientMessage) => void;
  /** Closes the connection. Safe to call many times. */
  close: () => void;
};

export type VoiceSignalOptions = {
  url: string;
  projectId: string;
  token: TokenSource;
  onReady: () => void;
  onMessage: (message: VoiceServerMessage) => void;
  /** Called once, when the connection could not be made or was lost (and never after `close`). */
  onLost: (reason: string) => void;
};

export function openVoiceSignal(options: VoiceSignalOptions): VoiceSignal {
  const doc = new Y.Doc();
  let closed = false;
  let lostReported = false;

  const close = () => {
    if (closed) return;
    closed = true;
    provider.destroy();
    doc.destroy();
  };
  const lost = (reason: string) => {
    if (closed || lostReported) return;
    lostReported = true;
    close();
    options.onLost(reason);
  };

  const provider = new HocuspocusProvider({
    url: options.url,
    name: `project:${options.projectId}`,
    document: doc,
    token: () => options.token.fresh(),
    onAuthenticated: () => {
      if (!closed) options.onReady();
    },
    onAuthenticationFailed: ({ reason }) => lost(`refused: ${reason}`),
    onStateless: ({ payload }) => {
      if (closed) return;
      const parsed = parseVoiceServerMessage(payload);
      if (parsed.ok) options.onMessage(parsed.message);
    },
    // A closed connection ends the call; the provider would otherwise reconnect without being asked
    onClose: () => lost("connection closed"),
    onDisconnect: () => lost("disconnected"),
  });

  return {
    send(message) {
      if (closed) return;
      provider.sendStateless(JSON.stringify(message));
    },
    close,
  };
}
