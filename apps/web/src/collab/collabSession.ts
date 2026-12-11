import { HocuspocusProvider } from "@hocuspocus/provider";
import { IndexeddbPersistence } from "y-indexeddb";
import * as Y from "yjs";
import { TOO_MANY_CONNECTIONS_REASON, type Scene } from "@sceneroom/shared";
import type { AwarenessLike } from "./editLocks";
import { createSceneBinding } from "./sceneBinding";
import { useCollabStore } from "./collabStore";
import type { TokenSource } from "./tokenSource";

export type SceneSessionOptions = {
  projectId: string;
  sceneId: string;
  url: string;
  /** Asked at every (re)connect, so an account token is always a fresh one. */
  token: TokenSource;
  /** The editor's scene right now. */
  scene: Scene;
  applyRemote: (scene: Scene) => void;
};

/** One scene shared online: its document, its offline copy in this browser, its connection and its binding. */
export type SceneSession = {
  /** Who is here and what they are doing (not saved; gone when the connection is). null if the connection has none. */
  awareness: AwarenessLike | null;
  localChanged: (scene: Scene) => void;
  /** Writes the changes still waiting into the document (and so into the browser's copy of it). */
  flush: () => void;
  destroy: () => void;
};

/** The name of a scene's document; the server accepts exactly this shape (apps/collab-server/src/documentName.ts). */
export function sceneDocumentName(projectId: string, sceneId: string): string {
  return `scene:${projectId}:${sceneId}`;
}

/**
 * Shares one scene: the document is kept in this browser (so work survives a reload or a lost connection), connected
 * to the server, and bound to the editor's scene.
 */
export function createSceneSession(options: SceneSessionOptions): SceneSession {
  const name = sceneDocumentName(options.projectId, options.sceneId);
  const setStatus = useCollabStore.getState().setStatus;
  const doc = new Y.Doc();
  let destroyed = false;

  const binding = createSceneBinding({
    doc,
    applyRemote: options.applyRemote,
    isReadOnly: () => useCollabStore.getState().readOnly,
    onIssues: (issues) => {
      for (const issue of issues) {
        console.warn(
          `Refused data from the shared document: ${issue.where}: ${issue.message}`,
        );
      }
    },
  });

  const offlineCopy = new IndexeddbPersistence(`sceneroom-collab:${name}`, doc);
  const provider = new HocuspocusProvider({
    url: options.url,
    name,
    document: doc,
    token: () => options.token.fresh(),
    onStatus: ({ status }) => {
      if (destroyed) return;
      // "connected" only means the socket is open: the server has not seen the token yet (see onAuthenticated)
      if (status === "connecting") setStatus("connecting");
      else if (status === "disconnected") setStatus("offline");
    },
    onSynced: ({ state }) => {
      if (state && !destroyed) binding.serverSynced();
    },
    onAuthenticated: ({ scope }) => {
      if (destroyed) return;
      // Read-only first: what watches for "online" (the file uploads) must already see it
      useCollabStore.getState().setReadOnly(scope === "readonly");
      setStatus("online");
    },
    onAuthenticationFailed: ({ reason }) => {
      if (destroyed) return;
      console.warn(`The server did not accept the link: ${reason}`);
      setStatus(
        "refused",
        reason === TOO_MANY_CONNECTIONS_REASON
          ? "You have too many SceneRoom tabs or windows open. Close some of them, then reload this page."
          : "The server did not accept this connection. A link may be wrong or expired, or you may not be a member of the project.",
      );
    },
  });

  // The offline copy is loaded into the document first; then the editor's scene meets it
  void offlineCopy.whenSynced.then(() => {
    if (!destroyed) binding.start(options.scene);
  });

  return {
    awareness: provider.awareness,
    localChanged: binding.localChanged,
    flush: binding.flush,
    destroy() {
      if (destroyed) return;
      binding.destroy();
      destroyed = true;
      provider.destroy();
      void offlineCopy.destroy();
      doc.destroy();
    },
  };
}
