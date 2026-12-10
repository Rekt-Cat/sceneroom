import { describe, expect, it } from "vitest";
import {
  VOICE_JOIN_CHECK_GAP_MS,
  VOICE_JOIN_TIMEOUT_MS,
  VOICE_MAX_DROPS,
  VOICE_MAX_SOCKETS_PER_USER,
  createVoiceRelay,
  type VoiceConnection,
} from "./voiceRelay";
import type { Logger } from "./logger";
import type { MemberLookup } from "./memberLookup";

const DOC = "project:p1";
const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendrecv\r\n";

type Fake = VoiceConnection & {
  sent: Record<string, unknown>[];
  closed: { code: number; reason: string } | null;
  fireClose: () => void;
};

function fake(userId: string | undefined, projectId = "p1"): Fake {
  const callbacks: (() => void)[] = [];
  const f: Fake = {
    context: { projectId, role: "viewer", ...(userId ? { userId } : {}) },
    sent: [],
    closed: null,
    send: (payload) => {
      f.sent.push(JSON.parse(payload) as Record<string, unknown>);
    },
    onClose: (cb) => callbacks.push(cb),
    close: (code, reason) => {
      f.closed = { code, reason };
      f.fireClose();
    },
    fireClose: () => {
      const todo = callbacks.splice(0);
      for (const cb of todo) cb();
    },
  };
  return f;
}

function setup(options: { maxPeople?: number; members?: MemberLookup } = {}) {
  const logs: string[] = [];
  const logger: Logger = {
    info: (m) => logs.push(m),
    warn: (m) => logs.push(m),
    error: (m) => logs.push(m),
  };
  let clock = 0;
  let counter = 0;
  const timers = new Map<number, { cb: () => void; at: number }>();
  let timerId = 0;
  const relay = createVoiceRelay({
    logger,
    ...(options.maxPeople ? { maxPeople: options.maxPeople } : {}),
    ...(options.members ? { members: options.members } : {}),
    now: () => clock,
    newId: () => `peer-id-${++counter}`,
    setTimer: (cb, ms) => {
      timers.set(++timerId, { cb, at: clock + ms });
      return timerId;
    },
    clearTimer: (h) => {
      timers.delete(h as number);
    },
  });
  return {
    relay,
    logs,
    advance(ms: number) {
      clock += ms;
      for (const [id, t] of [...timers]) {
        if (t.at <= clock) {
          timers.delete(id);
          t.cb();
        }
      }
    },
  };
}

const join = (name = "Ann") => JSON.stringify({ t: "voice/join", name });

async function joined(
  s: ReturnType<typeof setup>,
  userId: string,
  name = userId,
): Promise<Fake> {
  const c = fake(userId);
  s.relay.opened(c, DOC);
  await s.relay.handle(c, DOC, join(name));
  return c;
}

describe("voice relay", () => {
  it("lists the people already there and tells them about the newcomer", async () => {
    const s = setup();
    const a = await joined(s, "u1", "Ann");
    expect(a.sent[0]).toEqual({
      t: "voice/joined",
      you: "peer-id-1",
      max: 6,
      peers: [],
    });
    const b = await joined(s, "u2", "Bob");
    expect(b.sent[0]).toMatchObject({
      t: "voice/joined",
      you: "peer-id-2",
      peers: [{ id: "peer-id-1", name: "Ann", muted: false }],
    });
    expect(a.sent[1]).toEqual({
      t: "voice/peer-joined",
      peer: { id: "peer-id-2", name: "Bob", muted: false },
    });
    expect(s.relay.size(DOC)).toBe(2);
  });

  it("never sends account ids to other people", async () => {
    const s = setup();
    const a = await joined(s, "secret-user-1", "Ann");
    await joined(s, "secret-user-2", "Bob");
    expect(JSON.stringify(a.sent)).not.toContain("secret-user");
  });

  it("refuses a connection with no account (share-link guest)", () => {
    const s = setup();
    const guest = fake(undefined);
    s.relay.opened(guest, DOC);
    expect(guest.closed?.code).toBe(4403);
  });

  it("refuses a scene document", () => {
    const s = setup();
    const c = fake("u1");
    s.relay.opened(c, "scene:p1:s1");
    expect(c.closed?.code).toBe(4403);
  });

  it("refuses a message from a connection it never opened", async () => {
    const s = setup();
    const c = fake("u1");
    await s.relay.handle(c, DOC, join());
    expect(c.sent[0]).toEqual({ t: "voice/refused", reason: "not-allowed" });
  });

  it("refuses the same person twice, even from another tab", async () => {
    const s = setup();
    await joined(s, "u1");
    const second = fake("u1");
    s.relay.opened(second, DOC);
    await s.relay.handle(second, DOC, join());
    expect(second.sent[0]).toEqual({
      t: "voice/refused",
      reason: "already-in-call",
    });
    expect(s.relay.size(DOC)).toBe(1);
  });

  it("refuses when the call is full, and decides by arrival order", async () => {
    const s = setup({ maxPeople: 2 });
    await joined(s, "u1");
    await joined(s, "u2");
    const c = fake("u3");
    s.relay.opened(c, DOC);
    await s.relay.handle(c, DOC, join());
    expect(c.sent[0]).toEqual({ t: "voice/refused", reason: "full" });
    expect(s.relay.size(DOC)).toBe(2);
  });

  it("two joins at the same time: the last place goes to only one", async () => {
    const s = setup({ maxPeople: 2 });
    await joined(s, "u1");
    const b = fake("u2");
    const c = fake("u3");
    s.relay.opened(b, DOC);
    s.relay.opened(c, DOC);
    await Promise.all([
      s.relay.handle(b, DOC, join()),
      s.relay.handle(c, DOC, join()),
    ]);
    expect(s.relay.size(DOC)).toBe(2);
    const refused = [b, c].filter((x) => x.sent[0]?.t === "voice/refused");
    expect(refused).toHaveLength(1);
  });

  it("forwards a signal to the target only, with a server-set `from`", async () => {
    const s = setup();
    const a = await joined(s, "u1");
    const b = await joined(s, "u2");
    const c = await joined(s, "u3");
    a.sent.length = b.sent.length = c.sent.length = 0;
    await s.relay.handle(
      a,
      DOC,
      JSON.stringify({
        t: "voice/signal",
        to: "peer-id-2",
        data: { kind: "description", type: "offer", sdp: SDP },
      }),
    );
    expect(b.sent).toEqual([
      {
        t: "voice/signal",
        from: "peer-id-1",
        data: { kind: "description", type: "offer", sdp: SDP },
      },
    ]);
    expect(c.sent).toEqual([]);
    expect(a.sent).toEqual([]);
  });

  it("ignores a `from` the client sends", async () => {
    const s = setup();
    const a = await joined(s, "u1");
    await joined(s, "u2");
    await s.relay.handle(
      a,
      DOC,
      JSON.stringify({
        t: "voice/signal",
        from: "peer-id-9",
        to: "peer-id-2",
        data: { kind: "description", type: "offer", sdp: SDP },
      }),
    );
    // strict schema: the whole message is dropped
    const b = (await joined(s, "u3")).sent;
    expect(JSON.stringify(b)).not.toContain("peer-id-9");
  });

  it("drops a signal to oneself, to a stranger, or from someone who has not joined", async () => {
    const s = setup();
    const a = await joined(s, "u1");
    const b = await joined(s, "u2");
    b.sent.length = 0;
    const signal = (to: string) =>
      JSON.stringify({
        t: "voice/signal",
        to,
        data: { kind: "description", type: "offer", sdp: SDP },
      });
    await s.relay.handle(a, DOC, signal("peer-id-1"));
    await s.relay.handle(a, DOC, signal("peer-id-99"));
    const idle = fake("u3");
    s.relay.opened(idle, DOC);
    await s.relay.handle(idle, DOC, signal("peer-id-2"));
    expect(b.sent).toEqual([]);
  });

  it("does not forward between projects", async () => {
    const s = setup();
    await joined(s, "u1");
    const other = fake("u9", "p2");
    s.relay.opened(other, "project:p2");
    await s.relay.handle(other, "project:p2", join());
    expect(s.relay.size("project:p2")).toBe(1);
    await s.relay.handle(
      other,
      "project:p2",
      JSON.stringify({
        t: "voice/signal",
        to: "peer-id-1",
        data: { kind: "description", type: "offer", sdp: SDP },
      }),
    );
    expect(s.relay.size(DOC)).toBe(1);
  });

  it("tells the others about mute and leave", async () => {
    const s = setup();
    const a = await joined(s, "u1");
    const b = await joined(s, "u2");
    a.sent.length = 0;
    await s.relay.handle(
      b,
      DOC,
      JSON.stringify({ t: "voice/mute", muted: true }),
    );
    expect(a.sent).toEqual([
      { t: "voice/mute", from: "peer-id-2", muted: true },
    ]);
    a.sent.length = 0;
    await s.relay.handle(b, DOC, JSON.stringify({ t: "voice/leave" }));
    expect(a.sent).toEqual([{ t: "voice/peer-left", id: "peer-id-2" }]);
    expect(s.relay.size(DOC)).toBe(1);
  });

  it("removes a person whose connection closed, and frees the place", async () => {
    const s = setup({ maxPeople: 2 });
    const a = await joined(s, "u1");
    const b = await joined(s, "u2");
    a.sent.length = 0;
    b.fireClose();
    expect(a.sent).toEqual([{ t: "voice/peer-left", id: "peer-id-2" }]);
    await joined(s, "u3");
    expect(s.relay.size(DOC)).toBe(2);
  });

  it("closes a connection that never joins", () => {
    const s = setup();
    const c = fake("u1");
    s.relay.opened(c, DOC);
    s.advance(VOICE_JOIN_TIMEOUT_MS - 1);
    expect(c.closed).toBeNull();
    s.advance(1);
    expect(c.closed?.code).toBe(4403);
  });

  it("does not close a connection that joined", async () => {
    const s = setup();
    const c = await joined(s, "u1");
    s.advance(VOICE_JOIN_TIMEOUT_MS * 3);
    expect(c.closed).toBeNull();
  });

  it("allows only a few voice connections for one person", () => {
    const s = setup();
    const all = Array.from({ length: VOICE_MAX_SOCKETS_PER_USER + 1 }, () =>
      fake("u1"),
    );
    for (const c of all) s.relay.opened(c, DOC);
    expect(all.slice(0, -1).every((c) => c.closed === null)).toBe(true);
    expect(all.at(-1)?.closed?.code).toBe(4429);
  });

  describe("membership re-check at join", () => {
    it("refuses and closes a person who was removed", async () => {
      const s = setup({ members: { roleOf: async () => null } });
      const c = fake("u1");
      s.relay.opened(c, DOC);
      await s.relay.handle(c, DOC, join());
      expect(c.sent[0]).toEqual({ t: "voice/refused", reason: "not-allowed" });
      expect(c.closed?.code).toBe(4403);
      expect(s.relay.size(DOC)).toBe(0);
    });

    it("refuses when the check fails, without joining", async () => {
      const s = setup({
        members: {
          roleOf: async () => {
            throw new Error("db down");
          },
        },
      });
      const c = fake("u1");
      s.relay.opened(c, DOC);
      await s.relay.handle(c, DOC, join());
      expect(c.sent[0]).toEqual({ t: "voice/refused", reason: "not-allowed" });
      expect(s.relay.size(DOC)).toBe(0);
    });

    it("does not ask the database again when a joined person repeats join", async () => {
      let asked = 0;
      const s = setup({
        members: {
          roleOf: async () => {
            asked += 1;
            return "viewer";
          },
        },
      });
      const a = await joined(s, "u1");
      expect(asked).toBe(1);
      for (let i = 0; i < 50; i++) await s.relay.handle(a, DOC, join());
      expect(asked).toBe(1);
      expect(s.relay.size(DOC)).toBe(1);
    });

    it("asks the database at most once in a while for a person who is not in the call", async () => {
      let asked = 0;
      const s = setup({
        maxPeople: 1,
        members: {
          roleOf: async () => {
            asked += 1;
            return "viewer";
          },
        },
      });
      await joined(s, "u1");
      const c = fake("u2");
      s.relay.opened(c, DOC);
      for (let i = 0; i < 30; i++) await s.relay.handle(c, DOC, join());
      expect(asked).toBe(2);
      // the person is told they are too fast (one answer for each request, none costs a query)
      expect(c.sent.at(-1)).toEqual({
        t: "voice/refused",
        reason: "too-many-messages",
      });
      s.advance(VOICE_JOIN_CHECK_GAP_MS);
      await s.relay.handle(c, DOC, join());
      expect(asked).toBe(3);
    });

    it("closes a connection that keeps asking to join too fast", async () => {
      const s = setup({
        maxPeople: 1,
        members: { roleOf: async () => "viewer" },
      });
      await joined(s, "u1");
      const c = fake("u2");
      s.relay.opened(c, DOC);
      for (let i = 0; i < 300; i++) await s.relay.handle(c, DOC, join());
      expect(c.closed?.code).toBe(4429);
    });

    it("lets a current member join (any role)", async () => {
      const s = setup({ members: { roleOf: async () => "viewer" } });
      await joined(s, "u1");
      expect(s.relay.size(DOC)).toBe(1);
    });

    it("does not add a person who left while the check ran", async () => {
      let release: (role: "viewer") => void = () => undefined;
      const s = setup({
        members: {
          roleOf: () =>
            new Promise((resolve) => {
              release = resolve;
            }),
        },
      });
      const c = fake("u1");
      s.relay.opened(c, DOC);
      const pending = s.relay.handle(c, DOC, join());
      c.fireClose();
      release("viewer");
      await pending;
      expect(s.relay.size(DOC)).toBe(0);
    });
  });

  describe("limits", () => {
    it("drops too big messages without a reply and closes after many", async () => {
      const s = setup();
      const c = await joined(s, "u1");
      c.sent.length = 0;
      const big = JSON.stringify({ t: "voice/join", name: "x".repeat(20_000) });
      for (let i = 0; i < VOICE_MAX_DROPS; i++) {
        await s.relay.handle(c, DOC, big);
      }
      expect(c.closed?.code).toBe(4429);
    });

    it("answers a flood once, then drops quietly", async () => {
      const s = setup();
      const c = await joined(s, "u1");
      c.sent.length = 0;
      const mute = JSON.stringify({ t: "voice/mute", muted: true });
      for (let i = 0; i < 150; i++) await s.relay.handle(c, DOC, mute);
      const refusals = c.sent.filter((m) => m.t === "voice/refused");
      expect(refusals).toEqual([
        { t: "voice/refused", reason: "too-many-messages" },
      ]);
    });

    it("recovers when the sender slows down", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const b = await joined(s, "u2");
      const mute = JSON.stringify({ t: "voice/mute", muted: true });
      for (let i = 0; i < 150; i++) await s.relay.handle(b, DOC, mute);
      s.advance(5000);
      a.sent.length = 0;
      await s.relay.handle(
        b,
        DOC,
        JSON.stringify({ t: "voice/mute", muted: false }),
      );
      expect(a.sent).toEqual([
        { t: "voice/mute", from: "peer-id-2", muted: false },
      ]);
    });

    it("drops malformed messages", async () => {
      const s = setup();
      const c = await joined(s, "u1");
      c.sent.length = 0;
      await s.relay.handle(c, DOC, "not json");
      await s.relay.handle(c, DOC, JSON.stringify({ t: "voice/other" }));
      expect(c.sent).toEqual([]);
      expect(c.closed).toBeNull();
    });
  });

  it("writes no SDP, candidates or names to the logs", async () => {
    const s = setup({ members: { roleOf: async () => null } });
    const c = fake("u1");
    s.relay.opened(c, DOC);
    const secretName = "SecretName";
    await s.relay.handle(c, DOC, join(secretName));
    const t = setup();
    const a = await joined(t, "u1", secretName);
    await t.relay.handle(a, DOC, "{" + "x".repeat(20_000));
    await t.relay.handle(
      a,
      DOC,
      JSON.stringify({
        t: "voice/signal",
        to: "nobody",
        data: { kind: "description", type: "offer", sdp: SDP },
      }),
    );
    const text = [...s.logs, ...t.logs].join("\n");
    expect(text).not.toContain(secretName);
    expect(text).not.toContain("v=0");
    expect(text).not.toContain("m=audio");
  });

  it("writes at most one log line a minute per connection for dropped messages", async () => {
    const s = setup();
    const c = await joined(s, "u1");
    for (let i = 0; i < 20; i++) await s.relay.handle(c, DOC, "not json");
    expect(s.logs.filter((l) => l.includes("dropped"))).toHaveLength(1);
    s.advance(61_000);
    await s.relay.handle(c, DOC, "not json");
    expect(s.logs.filter((l) => l.includes("dropped"))).toHaveLength(2);
  });
  describe("edge cases from the plan", () => {
    const offer = (to: string) =>
      JSON.stringify({
        t: "voice/signal",
        to,
        data: { kind: "description", type: "offer", sdp: SDP },
      });

    it("closes after 200 malformed messages, and not after 199", async () => {
      const s = setup();
      const c = await joined(s, "u1");
      for (let i = 0; i < VOICE_MAX_DROPS - 1; i++) {
        await s.relay.handle(c, DOC, "not json");
      }
      expect(c.closed).toBeNull();
      await s.relay.handle(c, DOC, "not json");
      expect(c.closed?.code).toBe(4429);
    });

    it("a viewer can join, mute and signal (talking is not editing)", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const viewer = await joined(s, "u2");
      expect(viewer.context.role).toBe("viewer");
      a.sent.length = 0;
      await s.relay.handle(
        viewer,
        DOC,
        JSON.stringify({ t: "voice/mute", muted: true }),
      );
      await s.relay.handle(viewer, DOC, offer("peer-id-1"));
      expect(a.sent.map((m) => m.t)).toEqual(["voice/mute", "voice/signal"]);
    });

    it("a signal to a person in another project reaches nobody there", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const other = fake("u9", "p2");
      s.relay.opened(other, "project:p2");
      await s.relay.handle(other, "project:p2", join());
      other.sent.length = 0;
      await s.relay.handle(a, DOC, offer("peer-id-2"));
      expect(other.sent).toEqual([]);
    });

    it("a signal to someone who opened a connection but has not joined reaches nobody", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const idle = fake("u2");
      s.relay.opened(idle, DOC);
      await s.relay.handle(a, DOC, offer("peer-id-2"));
      expect(idle.sent).toEqual([]);
    });

    it("leaving twice tells the others once and does not break the call", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const b = await joined(s, "u2");
      a.sent.length = 0;
      const leave = JSON.stringify({ t: "voice/leave" });
      await s.relay.handle(b, DOC, leave);
      await s.relay.handle(b, DOC, leave);
      b.fireClose();
      expect(a.sent).toEqual([{ t: "voice/peer-left", id: "peer-id-2" }]);
      expect(s.relay.size(DOC)).toBe(1);
    });

    it("a person who left can join again and gets a new id", async () => {
      const s = setup();
      await joined(s, "u1");
      const b = await joined(s, "u2");
      await s.relay.handle(b, DOC, JSON.stringify({ t: "voice/leave" }));
      b.sent.length = 0;
      await s.relay.handle(b, DOC, join("Bob"));
      expect(b.sent[0]).toMatchObject({ t: "voice/joined", you: "peer-id-3" });
      expect(s.relay.size(DOC)).toBe(2);
    });

    it("a second join on the same connection adds nobody", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      await s.relay.handle(a, DOC, join("Ann"));
      expect(s.relay.size(DOC)).toBe(1);
    });

    it("messages from a person who left are dropped", async () => {
      const s = setup();
      const a = await joined(s, "u1");
      const b = await joined(s, "u2");
      await s.relay.handle(b, DOC, JSON.stringify({ t: "voice/leave" }));
      a.sent.length = 0;
      await s.relay.handle(b, DOC, offer("peer-id-1"));
      await s.relay.handle(
        b,
        DOC,
        JSON.stringify({ t: "voice/mute", muted: true }),
      );
      expect(a.sent).toEqual([]);
    });

    it("a refused connection keeps a free place for someone else when the call is full", async () => {
      const s = setup({ maxPeople: 2 });
      const a = await joined(s, "u1");
      await joined(s, "u2");
      const c = fake("u3");
      s.relay.opened(c, DOC);
      await s.relay.handle(c, DOC, join());
      a.fireClose();
      await s.relay.handle(c, DOC, join());
      expect(c.sent.at(-1)).toMatchObject({ t: "voice/joined" });
    });
  });
});
