import type { IncomingMessage, ServerResponse } from "node:http";
import { Server, type Connection } from "@hocuspocus/server";
import * as Y from "yjs";
import { readSceneFromDoc } from "@sceneroom/shared";
import { parseDocumentName } from "./documentName";
import { handleAdminRequest } from "./adminRoutes";
import { handleFileRequest } from "./fileRoutes";
import { handleHealthRequest } from "./healthRoute";
import type { FileStore } from "./fileStore";
import type { OwnerStore } from "./ownerStore";
import { handleShareRequest } from "./shareRoutes";
import { verifyLinkToken, type LinkRole } from "@sceneroom/link-token";
import type { Logger } from "./logger";
import { cachedMemberLookup, type MemberLookup } from "./memberLookup";
import type { DocumentStore } from "./store";
import { createVoiceRelay, type VoiceConnection } from "./voiceRelay";

/** How long the file routes remember who is a member (seconds of delay before a removal is felt there). */
const MEMBER_CACHE_MS = 5000;

export type CollabServerOptions = {
  /** 0 = pick a free port (tests). */
  port: number;
  host: string;
  /** The secret the link tokens are signed with. */
  secret: string;
  store: DocumentStore;
  /** Who owns each project's sharing, and which links are still valid. */
  owners: OwnerStore;
  logger: Logger;
  /** The biggest single message a client may send. */
  maxMessageBytes: number;
  /** The biggest a document may be when it is saved. */
  maxDocumentBytes: number;
  /** The big files (models, meshes, pictures), served at /files/<projectId>/<fileId>. */
  files: FileStore;
  /** The biggest single file, in bytes. */
  maxFileBytes: number;
  /** The most bytes all the files of one project may take together. */
  maxProjectFileBytes: number;
  /** Web pages from these origins may call the file routes (CORS). */
  allowedOrigins: readonly string[];
  /** Whether the share-link routes of stage A exist (default true). False: `/share/...` answers 404. */
  linkSharing?: boolean;
  /**
   * Who is a member now. When set, a token that names a person is checked against it at every connect and file request, so a
   * removed member is refused and a demoted one is read-only even with a token that has not run out. Tokens of share links
   * (no person) are not affected. Left out when the server has no accounts database.
   */
  members?: MemberLookup;
  /** The most people in one voice call (default 6). */
  voiceMaxPeople?: number;
  /** Save a document this long after its last change (ms), and at the latest this long after the first. */
  debounceMs?: number;
  maxDebounceMs?: number;
};

/** What the server remembers about a connection, from the moment its token was checked. */
/** `/share/...` when link sharing is switched off: not found (and nothing else is touched). */
function refuseSharing(
  request: IncomingMessage,
  response: ServerResponse,
): boolean {
  const path = new URL(request.url ?? "/", "http://localhost").pathname;
  if (!path.startsWith("/share/")) return false;
  response.writeHead(404, {
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(
    JSON.stringify({ error: "Link sharing is switched off on this server." }),
  );
  return true;
}

/** One adapter per Hocuspocus connection, so the relay's per-connection memory (a WeakMap) finds it again. */
const voiceAdapters = new WeakMap<Connection, VoiceConnection>();
function toVoiceConnection(connection: Connection): VoiceConnection {
  let adapter = voiceAdapters.get(connection);
  if (!adapter) {
    const context = connection.context as ConnectionContext;
    adapter = {
      context,
      send: (payload) => connection.sendStateless(payload),
      onClose: (callback) => {
        connection.onClose(() => callback());
      },
      close: (code, reason) => connection.webSocket.close(code, reason),
    };
    voiceAdapters.set(connection, adapter);
  }
  return adapter;
}

export type ConnectionContext = {
  projectId: string;
  role: LinkRole;
  /** Who the token was made for (tokens from accounts only), so that person can be disconnected. */
  userId?: string;
};

/**
 * Builds the collab server (not started yet; call `listen`). The rules, all enforced here and never left to the client:
 *
 * - a connection must show a valid link token, and the token must be for the project the document belongs to
 * - a "viewer" token gives a read-only connection: the server ignores its changes
 * - documents are named "project:<id>" or "scene:<projectId>:<sceneId>"; any other name is refused
 * - a message bigger than `maxMessageBytes` closes the connection; a document bigger than `maxDocumentBytes` is not saved
 * - documents are loaded from and saved to the store, so they survive a restart
 * - big files go through `/files/<projectId>/<fileId>` (see fileRoutes.ts), checked by the same tokens
 * - `/share/...` makes links for a project's owner and cancels them (see shareRoutes.ts); a cancelled link is refused everywhere
 */
export function createCollabServer(options: CollabServerOptions) {
  const { store, logger } = options;
  const voice = createVoiceRelay({
    logger,
    ...(options.voiceMaxPeople ? { maxPeople: options.voiceMaxPeople } : {}),
    ...(options.members ? { members: options.members } : {}),
  });
  const server = new Server({
    port: options.port,
    address: options.host,
    quiet: true,
    stopOnSignals: false,
    debounce: options.debounceMs ?? 2000,
    maxDebounce: options.maxDebounceMs ?? 10_000,
    // Applies before anyone has logged in, so a stranger cannot make the server buffer a huge message
    websocketOptions: { maxPayload: options.maxMessageBytes },

    async onAuthenticate({
      documentName,
      token,
      connectionConfig,
    }): Promise<ConnectionContext> {
      const name = parseDocumentName(documentName);
      if (!name) {
        logger.warn(`refused: bad document name "${documentName}"`);
        throw new Error("Unknown document");
      }
      const check = verifyLinkToken(token, options.secret);
      if (!check.ok) {
        logger.warn(`refused ${documentName}: ${check.reason}`);
        throw new Error("Not allowed");
      }
      if (check.projectId !== name.projectId) {
        logger.warn(`refused ${documentName}: token is for another project`);
        throw new Error("Not allowed");
      }
      if (check.generation !== options.owners.generation(check.projectId)) {
        logger.warn(`refused ${documentName}: the link was cancelled`);
        throw new Error("Not allowed");
      }
      let role = check.role;
      if (check.userId && options.members) {
        let current: LinkRole | null;
        try {
          current = await options.members.roleOf(check.projectId, check.userId);
        } catch (error) {
          // Cannot tell, so do not let them in
          logger.error(
            `refused ${documentName}: could not check membership (${error instanceof Error ? error.message : String(error)})`,
          );
          throw new Error("Not allowed");
        }
        if (!current) {
          logger.warn(`refused ${documentName}: not a member any more`);
          throw new Error("Not allowed");
        }
        role = current;
      }
      // A project document carries voice messages only and is never written, whatever the role
      if (role === "viewer" || name.kind === "project")
        connectionConfig.readOnly = true;
      return {
        projectId: check.projectId,
        role,
        ...(check.userId ? { userId: check.userId } : {}),
      };
    },

    // Voice calls use the project document's connection for small messages only (see voiceRelay.ts)
    async connected({ connection, documentName }) {
      if (parseDocumentName(documentName)?.kind !== "project") return;
      voice.opened(toVoiceConnection(connection), documentName);
    },

    async onStateless({ connection, documentName, payload }) {
      if (parseDocumentName(documentName)?.kind !== "project") return;
      await voice.handle(toVoiceConnection(connection), documentName, payload);
    },

    async onLoadDocument({ document, documentName }) {
      const saved = await store.load(documentName);
      if (saved) Y.applyUpdate(document, saved);
    },

    async onStoreDocument({ document, documentName }) {
      const state = Y.encodeStateAsUpdate(document);
      if (state.byteLength > options.maxDocumentBytes) {
        // Not saved: the last saved version stays. Loud on purpose, because the changes since then are at risk.
        logger.error(
          `NOT SAVED ${documentName}: ${state.byteLength} bytes is over the limit of ${options.maxDocumentBytes}`,
        );
        return;
      }
      await store.save(documentName, state);
      if (parseDocumentName(documentName)?.kind === "scene") {
        const { issues } = readSceneFromDoc(document);
        for (const issue of issues) {
          logger.warn(`${documentName}: ${issue.where}: ${issue.message}`);
        }
      }
    },
  });

  // The file and sharing routes answer first; every other request goes to Hocuspocus as before
  const hocuspocusHandler = server.requestHandler;
  const generationOf = (projectId: string) =>
    options.owners.generation(projectId);
  const fileMembers = options.members
    ? cachedMemberLookup(options.members, MEMBER_CACHE_MS)
    : undefined;
  /**
   * Closes the connections of a project (one person's when `userId` is given, else everybody's) and returns how many.
   * Closing the socket (not only resetting the document) makes the browser connect again from the start, so its token is
   * checked again, and a cancelled or removed one is refused. A reset on the same socket would not check it.
   */
  const closeConnections = (projectId: string, userId: string | null) => {
    let closed = 0;
    for (const [name, document] of [...server.hocuspocus.documents]) {
      if (parseDocumentName(name)?.projectId !== projectId) continue;
      for (const connection of [...document.connections.keys()]) {
        const owner = (connection.context as Partial<ConnectionContext>).userId;
        if (userId !== null && owner !== userId) continue;
        connection.webSocket.close(
          4403,
          userId === null
            ? "The links of this project were cancelled"
            : "You are no longer allowed in this project",
        );
        closed += 1;
      }
      if (userId === null) server.hocuspocus.closeConnections(name);
    }
    return closed;
  };
  const closeProjectConnections = (projectId: string) => {
    closeConnections(projectId, null);
  };
  server.httpServer.removeAllListeners("request");
  server.httpServer.on("request", (request, response) => {
    void (async () => {
      const handled =
        handleHealthRequest(request, response) ||
        (!(options.linkSharing ?? true) && refuseSharing(request, response)) ||
        (await handleShareRequest(request, response, {
          owners: options.owners,
          secret: options.secret,
          logger,
          allowedOrigins: options.allowedOrigins,
          closeProjectConnections,
        })) ||
        (await handleFileRequest(request, response, {
          store: options.files,
          secret: options.secret,
          logger,
          maxFileBytes: options.maxFileBytes,
          maxProjectBytes: options.maxProjectFileBytes,
          allowedOrigins: options.allowedOrigins,
          generationOf,
          ...(fileMembers ? { members: fileMembers } : {}),
        })) ||
        (await handleAdminRequest(request, response, {
          secret: options.secret,
          logger,
          disconnect: closeConnections,
        }));
      if (!handled) await hocuspocusHandler(request, response);
    })();
  });
  return server;
}
