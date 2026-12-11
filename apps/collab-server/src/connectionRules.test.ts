import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from "@hocuspocus/provider";
import * as Y from "yjs";
import { afterEach, describe, expect, it } from "vitest";
import { createLinkToken, type LinkRole } from "@sceneroom/link-token";
import { TOO_MANY_CONNECTIONS_REASON } from "@sceneroom/shared";
import { connect as tcpConnect } from "node:net";
import { createCollabServer } from "./createServer";
import { MemoryFileStore } from "./fileStore";
import type { Logger } from "./logger";
import { MemoryStore } from "./store";
import { TEST_ORIGIN, connectionTo } from "./testSocket";

const SECRET = "a-test-secret-that-is-long-enough-123";
const PROJECT = "proj1";
const doc = (n: number) => `scene:${PROJECT}:scene${n}`;
const forPerson = (userId: string, projectId = PROJECT) =>
  createLinkToken({ projectId, role: "editor", userId }, SECRET);

const until = async (condition: () => boolean, what: string) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > 4000) throw new Error(`Timed out: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
};

/** Opens a bare WebSocket and says whether the server let it through (a refused upgrade ends in an error). */
function tryOpen(url: string, origin?: string): Promise<"open" | "refused"> {
  return new Promise((resolve) => {
    const socket = new WebSocket(
      url,
      origin === undefined
        ? undefined
        : ({ headers: { Origin: origin } } as never),
    );
    socket.onopen = () => {
      socket.close();
      resolve("open");
    };
    socket.onerror = () => resolve("refused");
  });
}

describe("who may open a connection, and how many", () => {
  const servers: ReturnType<typeof createCollabServer>[] = [];
  const providers: HocuspocusProvider[] = [];

  afterEach(async () => {
    for (const provider of providers.splice(0)) provider.destroy();
    for (const server of servers.splice(0)) await server.destroy();
  });

  async function start(
    overrides: Partial<Parameters<typeof createCollabServer>[0]> = {},
  ) {
    const store = new MemoryStore();
    const lines: string[] = [];
    const logger: Logger = {
      info: (m) => lines.push(`info ${m}`),
      warn: (m) => lines.push(`warn ${m}`),
      error: (m) => lines.push(`error ${m}`),
    };
    const server = createCollabServer({
      port: 0,
      host: "127.0.0.1",
      secret: SECRET,
      store,
      owners: store,
      logger,
      maxMessageBytes: 1_048_576,
      maxDocumentBytes: 20_971_520,
      files: new MemoryFileStore(),
      maxFileBytes: 1_048_576,
      maxProjectFileBytes: 10_485_760,
      allowedOrigins: [TEST_ORIGIN],
      debounceMs: 20,
      maxDebounceMs: 100,
      ...overrides,
    });
    await server.listen();
    servers.push(server);
    return { server, lines };
  }

  function connect(
    server: ReturnType<typeof createCollabServer>,
    name: string,
    token: string,
  ) {
    let reason: string | null = null;
    const provider = new HocuspocusProvider({
      ...connectionTo(server.webSocketURL),
      name,
      document: new Y.Doc(),
      token,
      onAuthenticationFailed: (event) => {
        reason = event.reason;
      },
    });
    providers.push(provider);
    return { provider, failed: () => reason };
  }

  it("lets a page from an allowed address through and refuses any other address", async () => {
    const { server, lines } = await start();
    expect(await tryOpen(server.webSocketURL, TEST_ORIGIN)).toBe("open");
    expect(await tryOpen(server.webSocketURL, "https://example.com")).toBe(
      "refused",
    );
    expect(lines.some((l) => l.includes('"https://example.com"'))).toBe(true);
  });

  it("refuses a request that has no address at all, and an empty list means nobody", async () => {
    const { server, lines } = await start();
    expect(await tryOpen(server.webSocketURL)).toBe("refused");
    expect(lines.some((l) => l.includes("web address none"))).toBe(true);

    const closed = await start({ allowedOrigins: [] });
    expect(await tryOpen(closed.server.webSocketURL, TEST_ORIGIN)).toBe(
      "refused",
    );
  });

  it("a person over their limit is refused, and a closed connection frees the place", async () => {
    const { server, lines } = await start({ maxConnectionsPerUser: 2 });
    const first = connect(server, doc(1), forPerson("erin"));
    const second = connect(server, doc(2), forPerson("erin"));
    await until(
      () => first.provider.isAuthenticated && second.provider.isAuthenticated,
      "two connections open",
    );
    const third = connect(server, doc(3), forPerson("erin"));
    await until(() => third.failed() !== null, "third refused");
    expect(third.failed()).toBe(TOO_MANY_CONNECTIONS_REASON);
    expect(lines.some((l) => l.includes("too many connections"))).toBe(true);

    // Somebody else is not affected
    const other = connect(server, doc(1), forPerson("dave"));
    await until(() => other.provider.isAuthenticated, "dave in");

    first.provider.destroy();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const again = connect(server, doc(3), forPerson("erin"));
    await until(() => again.provider.isAuthenticated, "erin in again");
  });

  it("connects that arrive together cannot all get past the limit, even when the document loads slowly", async () => {
    const store = new MemoryStore();
    const realLoad = store.load.bind(store);
    store.load = async (name) => {
      await new Promise((resolve) => setTimeout(resolve, 60));
      return realLoad(name);
    };
    const { server } = await start({ maxConnectionsPerUser: 2, store });
    const clients = Array.from({ length: 8 }, (_, n) =>
      connect(server, doc(n), forPerson("erin")),
    );
    await until(
      () => clients.filter((c) => c.failed() !== null).length === 6,
      "six refused",
    );
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(clients.filter((c) => c.provider.isAuthenticated)).toHaveLength(2);
  });

  it("opening the same document many times on one socket counts every time", async () => {
    const { server } = await start({ maxConnectionsPerUser: 2 });
    const socket = new HocuspocusProviderWebsocket(
      connectionTo(server.webSocketURL),
    );
    const sessions = Array.from({ length: 6 }, () => {
      const provider = new HocuspocusProvider({
        websocketProvider: socket,
        sessionAwareness: true,
        name: doc(1),
        document: new Y.Doc(),
        token: forPerson("erin"),
      });
      provider.attach();
      providers.push(provider);
      return provider;
    });
    await new Promise((resolve) => setTimeout(resolve, 800));
    expect(sessions.filter((p) => p.isAuthenticated)).toHaveLength(2);
    socket.destroy();
  });

  it("answers a refused upgrade with a real 403 before it closes", async () => {
    const { server } = await start();
    const port = Number(new URL(server.webSocketURL).port);
    const reply = await new Promise<string>((resolve) => {
      const socket = tcpConnect(port, "127.0.0.1", () => {
        socket.write(
          "GET / HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nOrigin: https://example.com\r\n\r\n",
        );
      });
      let text = "";
      socket.on("data", (chunk) => (text += String(chunk)));
      socket.on("close", () => resolve(text));
    });
    expect(reply.startsWith("HTTP/1.1 403")).toBe(true);
  });

  it("a person at the limit does not cost a database question", async () => {
    let asked = 0;
    const { server } = await start({
      maxConnectionsPerUser: 1,
      members: {
        roleOf: async (): Promise<LinkRole | null> => {
          asked += 1;
          return "editor";
        },
      },
    });
    const first = connect(server, doc(1), forPerson("erin"));
    await until(() => first.provider.isAuthenticated, "first in");
    expect(asked).toBe(1);
    // Other projects, so the cache has no answer for them: only the limit check can spare the database
    const more = ["pb", "pc", "pd"].map((project) =>
      connect(server, `scene:${project}:s1`, forPerson("erin", project)),
    );
    await until(() => more.every((c) => c.failed() !== null), "all refused");
    expect(asked).toBe(1);
  });

  it("an open connection keeps its place after the reservation time has passed", async () => {
    let time = 0;
    const { server } = await start({
      maxConnectionsPerUser: 1,
      connectionClock: () => time,
    });
    const first = connect(server, doc(1), forPerson("erin"));
    await until(() => first.provider.isAuthenticated, "first in");
    // Longer than a reservation lasts: only a confirmed place survives this
    time += 10 * 60_000;
    const second = connect(server, doc(2), forPerson("erin"));
    await until(() => second.failed() !== null, "second refused");
    expect(second.failed()).toBe(TOO_MANY_CONNECTIONS_REASON);
  });

  it("asks the database once for several connects of the same person within the cache time", async () => {
    let asked = 0;
    const { server } = await start({
      members: {
        roleOf: async (): Promise<LinkRole | null> => {
          asked += 1;
          return "editor";
        },
      },
    });
    const clients = [1, 2, 3].map((n) =>
      connect(server, doc(n), forPerson("erin")),
    );
    await until(
      () => clients.every((c) => c.provider.isAuthenticated),
      "all connected",
    );
    expect(asked).toBe(1);
  });
});
