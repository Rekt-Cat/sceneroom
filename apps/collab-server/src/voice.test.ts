import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import { afterEach, describe, expect, it } from "vitest";
import { createLinkToken, type LinkRole } from "@sceneroom/link-token";
import {
  parseVoiceServerMessage,
  type VoiceServerMessage,
} from "@sceneroom/shared";
import { createCollabServer } from "./createServer";
import { MemoryFileStore } from "./fileStore";
import type { Logger } from "./logger";
import type { MemberLookup } from "./memberLookup";
import { MemoryStore } from "./store";
import { TEST_ORIGIN, connectionTo } from "./testSocket";

const SECRET = "a-test-secret-that-is-long-enough-123";
const PROJECT = "proj1";
const DOC = `project:${PROJECT}`;
const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";

const token = (
  role: LinkRole,
  userId: string | undefined,
  projectId = PROJECT,
) =>
  createLinkToken({ projectId, role, ...(userId ? { userId } : {}) }, SECRET);

async function until(condition: () => boolean, what: string, ms = 4000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > ms) throw new Error(`Timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Voice = {
  provider: HocuspocusProvider;
  messages: VoiceServerMessage[];
  closed: () => boolean;
  failed: () => boolean;
  send: (message: unknown) => void;
};

describe("voice over the collab server", () => {
  const servers: ReturnType<typeof createCollabServer>[] = [];
  const voices: Voice[] = [];
  afterEach(async () => {
    for (const v of voices.splice(0)) v.provider.destroy();
    for (const s of servers.splice(0)) await s.destroy();
  });

  async function start(members?: MemberLookup) {
    const store = new MemoryStore();
    const lines: string[] = [];
    const logger: Logger = {
      info: (m) => lines.push(m),
      warn: (m) => lines.push(m),
      error: (m) => lines.push(m),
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
      voiceMaxPeople: 2,
      ...(members ? { members } : {}),
    });
    await server.listen();
    servers.push(server);
    return { server, store, lines };
  }

  function open(
    server: ReturnType<typeof createCollabServer>,
    tok: string,
    name = DOC,
  ): Voice {
    const messages: VoiceServerMessage[] = [];
    let closed = false;
    let failed = false;
    const provider = new HocuspocusProvider({
      ...connectionTo(server.webSocketURL),
      name,
      document: new Y.Doc(),
      token: tok,
      onStateless: ({ payload }) => {
        const parsed = parseVoiceServerMessage(payload);
        if (parsed.ok) messages.push(parsed.message);
      },
      onAuthenticationFailed: () => {
        failed = true;
      },
      onClose: () => {
        closed = true;
      },
    });
    const v: Voice = {
      provider,
      messages,
      closed: () => closed,
      failed: () => failed,
      send: (m) => provider.sendStateless(JSON.stringify(m)),
    };
    voices.push(v);
    return v;
  }

  async function ready(v: Voice) {
    await until(() => v.provider.isAuthenticated, "voice connection ready");
  }

  const kinds = (v: Voice) => v.messages.map((m) => m.t);

  it("two members join, signal each other and see each other leave", async () => {
    const { server } = await start();
    const a = open(server, token("editor", "u1"));
    await ready(a);
    a.send({ t: "voice/join", name: "Ann" });
    await until(() => kinds(a).includes("voice/joined"), "a joined");
    // A viewer can talk too (voice is not editing)
    const b = open(server, token("viewer", "u2"));
    await ready(b);
    b.send({ t: "voice/join", name: "Bob" });
    await until(() => kinds(b).includes("voice/joined"), "b joined");
    await until(() => kinds(a).includes("voice/peer-joined"), "a told");
    const joinedB = b.messages.find((m) => m.t === "voice/joined");
    const joinedA = a.messages.find((m) => m.t === "voice/joined");
    if (joinedB?.t !== "voice/joined" || joinedA?.t !== "voice/joined")
      throw new Error("no joined");
    expect(joinedB.peers).toHaveLength(1);

    b.send({
      t: "voice/signal",
      to: joinedB.peers[0]!.id,
      data: { kind: "description", type: "offer", sdp: SDP },
    });
    await until(() => kinds(a).includes("voice/signal"), "a got the offer");
    const got = a.messages.find((m) => m.t === "voice/signal");
    expect(got).toMatchObject({ from: joinedB.you });

    b.provider.destroy();
    await until(() => kinds(a).includes("voice/peer-left"), "a told b left");
  });

  it("refuses the third person when the call is full", async () => {
    const { server } = await start();
    const people = ["u1", "u2", "u3"].map((u) =>
      open(server, token("editor", u)),
    );
    for (const p of people) await ready(p);
    for (const [i, p] of people.entries()) {
      p.send({ t: "voice/join", name: `P${i}` });
      await until(() => p.messages.length > 0, `answer ${i}`);
    }
    expect(people[2]!.messages[0]).toEqual({
      t: "voice/refused",
      reason: "full",
    });
  });

  it("closes a link-share token with no person", async () => {
    const { server } = await start();
    const guest = open(server, token("viewer", undefined));
    await until(
      () => guest.closed() && guest.provider.isAuthenticated === false,
      "guest closed",
    );
    guest.send({ t: "voice/join", name: "Eve" });
    await pause(100);
    expect(guest.messages).toEqual([]);
  });

  it("refuses a token for another project and a missing token", async () => {
    const { server } = await start();
    const other = open(server, token("editor", "u1", "proj2"));
    const none = open(server, "not-a-token");
    await until(() => other.failed() && none.failed(), "both refused");
    other.send({ t: "voice/join", name: "X" });
    await pause(100);
    expect(other.messages).toEqual([]);
  });

  it("does not forward a message to a person of another project", async () => {
    const { server } = await start();
    const a = open(server, token("editor", "u1"));
    const c = open(server, token("editor", "u9", "proj2"), "project:proj2");
    await ready(a);
    await ready(c);
    a.send({ t: "voice/join", name: "Ann" });
    c.send({ t: "voice/join", name: "Cat" });
    await until(
      () =>
        kinds(a).includes("voice/joined") && kinds(c).includes("voice/joined"),
      "both joined",
    );
    const idA = (a.messages[0] as { you: string }).you;
    c.send({
      t: "voice/signal",
      to: idA,
      data: { kind: "description", type: "offer", sdp: SDP },
    });
    await pause(150);
    expect(kinds(a)).toEqual(["voice/joined"]);
  });

  it("saves nothing for the project document and logs no call content", async () => {
    const { server, store, lines } = await start();
    const a = open(server, token("editor", "u1"));
    const b = open(server, token("editor", "u2"));
    await ready(a);
    await ready(b);
    a.send({ t: "voice/join", name: "SecretAnn" });
    b.send({ t: "voice/join", name: "SecretBob" });
    await until(() => kinds(b).includes("voice/joined"), "joined");
    a.send({
      t: "voice/signal",
      to: (b.messages[0] as { you: string }).you,
      data: { kind: "description", type: "offer", sdp: SDP },
    });
    await pause(300);
    expect(await store.load(DOC)).toBeNull();
    const logged = lines.join("\n");
    expect(logged).not.toContain("SecretAnn");
    expect(logged).not.toContain("m=audio");
  });

  it("a malformed message reaches nobody", async () => {
    const { server } = await start();
    const a = open(server, token("editor", "u1"));
    const b = open(server, token("editor", "u2"));
    await ready(a);
    await ready(b);
    a.send({ t: "voice/join", name: "Ann" });
    await until(() => kinds(a).includes("voice/joined"), "joined");
    // Hocuspocus refuses client-sent broadcasts; nothing may arrive at b
    try {
      (
        a.provider as unknown as { sendStateless: (p: string) => void }
      ).sendStateless("x");
    } catch {
      /* the provider may refuse it itself */
    }
    await pause(150);
    expect(b.messages).toEqual([]);
  });
  describe("with the membership check on (a database of members)", () => {
    it("refuses a removed member's old token, and lets a current member in", async () => {
      const { server } = await start({
        roleOf: async (_project, user) => (user === "u-gone" ? null : "editor"),
      });
      const gone = open(server, token("editor", "u-gone"));
      await until(() => gone.failed(), "removed member refused");
      const here = open(server, token("editor", "u1"));
      await ready(here);
    });

    it("closes a person who was removed after connecting, when they try to join", async () => {
      let member = true;
      const { server } = await start({
        roleOf: async () => (member ? "viewer" : null),
      });
      const a = open(server, token("viewer", "u1"));
      await ready(a);
      member = false;
      a.send({ t: "voice/join", name: "Ann" });
      await until(() => kinds(a).includes("voice/refused"), "refused");
      await until(() => a.closed(), "closed");
      expect(kinds(a)).not.toContain("voice/joined");
    });

    it("asks the database once for the connect and once for the join, however often join is repeated", async () => {
      let asked = 0;
      const { server } = await start({
        roleOf: async () => {
          asked += 1;
          return "viewer";
        },
      });
      const a = open(server, token("viewer", "u1"));
      await ready(a);
      a.send({ t: "voice/join", name: "Ann" });
      await until(() => kinds(a).includes("voice/joined"), "joined");
      for (let i = 0; i < 40; i++) a.send({ t: "voice/join", name: "Ann" });
      await pause(300);
      expect(asked).toBe(2);
    });
  });
});
