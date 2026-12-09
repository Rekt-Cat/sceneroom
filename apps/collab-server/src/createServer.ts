import { randomUUID } from "node:crypto";
import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import {
  readSceneFromDoc,
  TOO_MANY_CONNECTIONS_REASON,
} from "@sceneroom/shared";
import { parseDocumentName } from "./documentName";
import { handleAdminRequest } from "./adminRoutes";
import { handleFileRequest } from "./fileRoutes";
import { handleHealthRequest } from "./healthRoute";
import type { FileStore } from "./fileStore";
import type { OwnerStore } from "./ownerStore";
import { handleShareRequest, refuseSharing } from "./shareRoutes";
import { verifyLinkToken, type LinkRole } from "@sceneroom/link-token";
import type { Logger } from "./logger";
import { createConnectionCap } from "./connectionCap";
import { cachedMemberLookup, type MemberLookup } from "./memberLookup";
import { originAllowed, printableOrigin } from "./originCheck";
import type { DocumentStore } from "./store";
import type { ConnectionContext } from "./connectionContext";
import { toVoiceConnection } from "./voiceAdapter";
import { createVoiceRelay } from "./voiceRelay";

/** How long the file routes and the connect check remember who is a member (ms of delay before a removal is felt there). */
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
  /** Web pages from these origins may call the file routes (CORS) and open a connection (a request without one is refused). */
  allowedOrigins: readonly string[];
  /** Whether the share-link routes of stage A exist (default true). False: `/share/...` answers 404. */
  linkSharing?: boolean;
  /**
   * Who is a member now. When set, a token that names a person is checked against it when a connection opens and at every
   * file request, so a removed member is refused and a demoted one is read-only even with a token that has not run out.
   * The answer is remembered for `MEMBER_CACHE_MS`; the app's disconnect call (removal, role change, project deletion)
   * drops it at once, so only a change made without that call is felt up to that long later. Tokens of share links (no
   * person) are not affected. Left out when the server has no accounts database.
   */
  members?: MemberLookup;
  /** The most connections one signed-in person may hold at once (default 10). */
  maxConnectionsPerUser?: number;
  /** The clock of the connection limit, in ms. For tests. */
  connectionClock?: () => number;
  /** The most people in one voice call (default 6). */
  voiceMaxPeople?: number;
  /** Save a document this long after its last change (ms), and at the latest this long after the first. */
  debounceMs?: number;
  maxDebounceMs?: number;
};

/** The refusal for a person at the limit; its `reason` reaches the browser, which shows its own message. */
function tooManyConnections(logger: Logger, documentName: string): Error {
  logger.warn(`refused ${documentName}: too many connections`);
  return Object.assign(new Error("Too many connections"), {
    reason: TOO_MANY_CONNECTIONS_REASON,
  });
}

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
  const cachedMembers = options.members
    ? cachedMemberLookup(options.members, MEMBER_CACHE_MS)
    : undefined;
  const cap = createConnectionCap(
    options.maxConnectionsPerUser ?? 10,
    options.connectionClock,
  );
  const server = new Server({
    port: options.port,
    address: options.host,
    quiet: true,
    stopOnSignals: false,
    debounce: options.debounceMs ?? 2000,
    maxDebounce: options.maxDebounceMs ?? 10_000,
    // Applies before anyone has logged in, so a stranger cannot make the server buffer a huge message
    websocketOptions: { maxPayload: options.maxMessageBytes },

    // The only moment the server sees the page address of a browser connection: refuse other websites here
    async onUpgrade({ request, socket }) {
      const origin = request.headers.origin;
      if (originAllowed(origin, options.allowedOrigins)) return;
      logger.warn(`refused connection: web address ${printableOrigin(origin)}`);
      // Send the answer, then close once it has gone out (closing at once can drop it)
      socket.end(
        "HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
        () => socket.destroy(),
      );
      // Hocuspocus stops the upgrade when a hook rejects, and ignores a rejection that carries no error
      return Promise.reject();
    },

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
      // Cheap check first: a person who is at the limit does not cost a database question
      if (check.userId && cap.isFull(check.userId))
        throw tooManyConnections(logger, documentName);
      if (check.userId && cachedMembers) {
        let current: LinkRole | null;
        try {
          current = await cachedMembers.roleOf(check.projectId, check.userId);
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

      // The place is reserved in the same step as the check, so connections that arrive together cannot all pass
      const connectionId = randomUUID();
      if (check.userId && !cap.tryReserve(check.userId, connectionId)) {
        throw tooManyConnections(logger, documentName);
      }
      // A project document carries voice messages only and is never written, whatever the role
      if (role === "viewer" || name.kind === "project")
        connectionConfig.readOnly = true;
      return {
        projectId: check.projectId,
        role,
        ...(check.userId ? { userId: check.userId, connectionId } : {}),
      };
    },

    // Voice calls use the project document's connection for small messages only (see voiceRelay.ts)
    async connected({ connection, documentName, context }) {
      const { userId, connectionId } = context as Partial<ConnectionContext>;
      if (userId && connectionId) cap.confirm(userId, connectionId);
      if (parseDocumentName(documentName)?.kind !== "project") return;
      voice.opened(toVoiceConnection(connection), documentName);
    },

    async onDisconnect({ context }) {
      const { userId, connectionId } = context as Partial<ConnectionContext>;
      if (userId && connectionId) cap.remove(userId, connectionId);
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
  /**
   * Closes the connections of a project (one person's when `userId` is given, else everybody's) and returns how many.
   * Closing the socket (not only resetting the document) makes the browser connect again from the start, so its token is
   * checked again, and a cancelled or removed one is refused. A reset on the same socket would not check it.
   */
  const closeConnections = (projectId: string, userId: string | null) => {
    let closed = 0;
    // A removed person (or anyone, when the project was deleted or its links cancelled) must not get back in on a
    // remembered answer
    if (userId !== null) cachedMembers?.forget(projectId, userId);
    else cachedMembers?.forgetProject(projectId);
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
          ...(cachedMembers ? { members: cachedMembers } : {}),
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
