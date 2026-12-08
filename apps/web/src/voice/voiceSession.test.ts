import { describe, expect, it } from "vitest";
import type { VoiceServerMessage } from "@sceneroom/shared";
import { createMeshEngine, type SessionDeps } from "./voiceSession";
import type { PeerLinkOptions } from "./peerLink";
import type { VoiceSignalOptions } from "./voiceSignal";

const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";

function setup(overrides: Partial<SessionDeps> = {}) {
  const track = {
    enabled: true,
    stopped: false,
    onended: null as null | (() => void),
  };
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
  } as unknown as MediaStream;
  const sent: unknown[] = [];
  const log = {
    signalClosed: 0,
    metersStopped: 0,
    linksClosed: 0,
    soundsStopped: 0,
    intervals: 0,
    intervalsCleared: 0,
  };
  let signalOptions: VoiceSignalOptions | null = null;
  const links: {
    options: Omit<PeerLinkOptions, "createConnection">;
    started: boolean;
    closed: boolean;
    signals: unknown[];
  }[] = [];
  const stopTrack = () => {
    track.stopped = true;
  };
  (track as unknown as { stop: () => void }).stop = stopTrack;
  const deps: SessionDeps = {
    getTarget: () => ({
      url: "ws://x",
      projectId: "p1",
      token: { fresh: async () => "t", cached: async () => "t" },
    }),
    unavailableReason: () => null,
    getMicrophone: async () => stream,
    openSignal: (o) => {
      signalOptions = o;
      return {
        send: (m) => sent.push(m),
        close: () => {
          log.signalClosed += 1;
        },
      };
    },
    createLink: (o) => {
      const link = {
        options: o,
        started: false,
        closed: false,
        signals: [] as unknown[],
      };
      links.push(link);
      return {
        start: () => {
          link.started = true;
        },
        handleSignal: (d) => link.signals.push(d),
        close: () => {
          link.closed = true;
          log.linksClosed += 1;
        },
      };
    },
    playRemote: () => ({
      stop: () => {
        log.soundsStopped += 1;
      },
      resume: () => undefined,
    }),
    createMeter: () => ({
      read: () => -100,
      stop: () => {
        log.metersStopped += 1;
      },
    }),
    setInterval: () => {
      log.intervals += 1;
      return log.intervals;
    },
    clearInterval: () => {
      log.intervalsCleared += 1;
    },
    ...overrides,
  };
  const engine = createMeshEngine(deps);
  const server = (m: VoiceServerMessage) => signalOptions!.onMessage(m);
  return {
    engine,
    track,
    sent,
    log,
    links,
    server,
    signal: () => signalOptions!,
  };
}

const joinedMsg = (
  peers: { id: string; name: string; muted: boolean }[] = [],
): VoiceServerMessage => ({
  t: "voice/joined",
  you: "me-00000001",
  max: 6,
  peers,
});
const bob = { id: "bob-0000001", name: "Bob", muted: false };

async function inCall(peers = [bob]) {
  const s = setup();
  await s.engine.join("Ann");
  s.signal().onReady();
  s.server(joinedMsg(peers));
  return s;
}

describe("voice session", () => {
  it("opens the microphone, joins when the connection is ready and offers to the people already there", async () => {
    const s = await inCall();
    expect(s.sent[0]).toEqual({ t: "voice/join", name: "Ann" });
    expect(s.engine.getState()).toMatchObject({
      phase: "in-call",
      you: "me-00000001",
      max: 6,
    });
    expect(s.links).toHaveLength(1);
    expect(s.links[0]?.options.offerer).toBe(true);
    expect(s.links[0]?.started).toBe(true);
  });

  it("answers (does not offer) to someone who joins later", async () => {
    const s = await inCall([]);
    s.server({ t: "voice/peer-joined", peer: bob });
    expect(s.links[0]?.options.offerer).toBe(false);
    expect(s.engine.getState().people).toHaveLength(1);
  });

  it("sends setup messages to the right person and routes incoming ones", async () => {
    const s = await inCall();
    s.links[0]!.options.send({ kind: "description", type: "offer", sdp: SDP });
    expect(s.sent.at(-1)).toMatchObject({ t: "voice/signal", to: bob.id });
    s.server({
      t: "voice/signal",
      from: bob.id,
      data: { kind: "description", type: "answer", sdp: SDP },
    });
    expect(s.links[0]?.signals).toHaveLength(1);
    s.server({
      t: "voice/signal",
      from: "nobody-00001",
      data: { kind: "description", type: "answer", sdp: SDP },
    });
    expect(s.links[0]?.signals).toHaveLength(1);
  });

  it("mute switches the track off without a new negotiation, and tells the others", async () => {
    const s = await inCall();
    s.engine.setMuted(true);
    expect(s.track.enabled).toBe(false);
    expect(s.sent.at(-1)).toEqual({ t: "voice/mute", muted: true });
    expect(s.engine.getState().muted).toBe(true);
    s.engine.setMuted(false);
    expect(s.track.enabled).toBe(true);
  });

  it("shows other people's mute and removes the ones who leave", async () => {
    const s = await inCall();
    s.server({ t: "voice/mute", from: bob.id, muted: true });
    expect(s.engine.getState().people[0]?.muted).toBe(true);
    s.server({ t: "voice/peer-left", id: bob.id });
    expect(s.engine.getState().people).toEqual([]);
    expect(s.links[0]?.closed).toBe(true);
    expect(s.log.soundsStopped).toBe(0);
  });

  it("marks a failed link with a plain sentence naming the person", async () => {
    const s = await inCall();
    s.links[0]!.options.onState("failed");
    expect(s.engine.getState().people[0]?.link).toBe("failed");
    expect(s.engine.getState().notice).toContain("Bob");
  });

  it("leave stops the track, links, sounds, meter, timer and connection, and twice is safe", async () => {
    const s = await inCall();
    s.links[0]!.options.onRemoteStream({} as MediaStream);
    s.engine.leave();
    expect(s.track.stopped).toBe(true);
    expect(s.log).toMatchObject({
      signalClosed: 1,
      metersStopped: 1,
      linksClosed: 1,
      soundsStopped: 1,
      intervalsCleared: 1,
    });
    expect(s.sent.at(-1)).toEqual({ t: "voice/leave" });
    expect(s.engine.getState().phase).toBe("off");
    s.engine.leave();
    expect(s.log.signalClosed).toBe(1);
  });

  it("a lost connection ends the call, stops the microphone and says so", async () => {
    const s = await inCall();
    s.signal().onLost("connection closed");
    expect(s.track.stopped).toBe(true);
    expect(s.engine.getState()).toMatchObject({ phase: "ended" });
    expect(s.engine.getState().notice).toMatch(/lost/);
  });

  it("a refusal ends the call with the reason and stops the microphone", async () => {
    const s = setup();
    await s.engine.join("Ann");
    s.signal().onReady();
    s.server({ t: "voice/refused", reason: "full" });
    expect(s.track.stopped).toBe(true);
    expect(s.engine.getState().notice).toMatch(/full/);
    const t = setup();
    await t.engine.join("Ann");
    t.server({ t: "voice/refused", reason: "already-in-call" });
    expect(t.engine.getState().notice).toMatch(/another tab/);
  });

  it("an unplugged microphone ends the call", async () => {
    const s = await inCall();
    s.track.onended?.();
    expect(s.engine.getState().phase).toBe("ended");
    expect(s.track.stopped).toBe(true);
  });

  it("a blocked microphone gives the message, no join, nothing left open", async () => {
    const s = setup({
      getMicrophone: async () => {
        throw { name: "NotAllowedError" };
      },
    });
    await s.engine.join("Ann");
    expect(s.engine.getState().phase).toBe("ended");
    expect(s.engine.getState().notice).toMatch(/blocked/);
    expect(s.sent).toEqual([]);
  });

  it("tries plain audio once when the settings are not supported", async () => {
    const calls: MediaStreamConstraints[] = [];
    const base = setup();
    const s = setup({
      getMicrophone: async (c) => {
        calls.push(c);
        if (calls.length === 1) throw { name: "OverconstrainedError" };
        return {
          getTracks: () => [],
          getAudioTracks: () => [],
        } as unknown as MediaStream;
      },
    });
    await s.engine.join("Ann");
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual({ audio: true });
    expect(base.engine.getState().phase).toBe("off");
  });

  it("leaving while the browser still asks for the microphone does not keep it", async () => {
    let release: (stream: MediaStream) => void = () => undefined;
    const track = {
      stopped: false,
      enabled: true,
      stop() {
        this.stopped = true;
      },
    };
    const s = setup({
      getMicrophone: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    });
    const joining = s.engine.join("Ann");
    s.engine.leave();
    release({
      getTracks: () => [track],
      getAudioTracks: () => [track],
    } as unknown as MediaStream);
    await joining;
    expect(track.stopped).toBe(true);
    expect(s.sent).toEqual([]);
    expect(s.engine.getState().phase).toBe("off");
  });

  it("a second Join press while joining does nothing", async () => {
    let asked = 0;
    const s = setup({
      getMicrophone: async () => {
        asked += 1;
        return {
          getTracks: () => [],
          getAudioTracks: () => [],
        } as unknown as MediaStream;
      },
    });
    await Promise.all([s.engine.join("Ann"), s.engine.join("Ann")]);
    expect(asked).toBe(1);
  });

  it("says why voice is not possible, without asking for the microphone", async () => {
    let asked = false;
    const s = setup({
      unavailableReason: () => "Voice needs a secure page (https).",
      getMicrophone: async () => {
        asked = true;
        return {} as MediaStream;
      },
    });
    await s.engine.join("Ann");
    expect(asked).toBe(false);
    expect(s.engine.getState().notice).toMatch(/secure/);
    const none = setup({ getTarget: () => null });
    await none.engine.join("Ann");
    expect(none.engine.getState().phase).toBe("ended");
  });

  it("ignores messages from an old call after leaving", async () => {
    const s = await inCall();
    const old = s.signal();
    s.engine.leave();
    old.onMessage(joinedMsg([bob]));
    old.onLost("late");
    expect(s.engine.getState().phase).toBe("off");
  });
  it("maps every microphone error to a message and retries only when over-constrained", async () => {
    const cases: [string, RegExp][] = [
      ["NotAllowedError", /blocked/],
      ["SecurityError", /blocked/],
      ["NotFoundError", /No microphone/],
      ["NotReadableError", /in use/],
      ["SomethingNew", /could not be opened/],
    ];
    for (const [name, message] of cases) {
      let asked = 0;
      const s = setup({
        getMicrophone: async () => {
          asked += 1;
          throw { name };
        },
      });
      await s.engine.join("Ann");
      expect(s.engine.getState().phase, name).toBe("ended");
      expect(s.engine.getState().notice, name).toMatch(message);
      expect(asked, name).toBe(1);
      expect(s.sent, name).toEqual([]);
    }
  });

  it("when plain audio also fails, shows that error and stops after two tries", async () => {
    const calls: MediaStreamConstraints[] = [];
    const s = setup({
      getMicrophone: async (c) => {
        calls.push(c);
        throw {
          name: calls.length === 1 ? "OverconstrainedError" : "NotAllowedError",
        };
      },
    });
    await s.engine.join("Ann");
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual({ audio: true });
    expect(s.engine.getState().phase).toBe("ended");
    expect(s.engine.getState().notice).toMatch(/blocked/);
    expect(s.sent).toEqual([]);
  });

  it("pressing Join while already in the call does not open the microphone or join again", async () => {
    let asked = 0;
    const s = setup({
      getMicrophone: async () => {
        asked += 1;
        return {
          getTracks: () => [],
          getAudioTracks: () => [],
        } as unknown as MediaStream;
      },
    });
    await s.engine.join("Ann");
    s.signal().onReady();
    s.server(joinedMsg([]));
    await s.engine.join("Ann");
    expect(asked).toBe(1);
    const joins = s.sent.filter((m) => (m as { t: string }).t === "voice/join");
    expect(joins).toHaveLength(1);
  });

  it("a full call ends with a notice, stops the microphone and starts no link", async () => {
    const s = setup();
    await s.engine.join("Ann");
    s.signal().onReady();
    s.server({ t: "voice/refused", reason: "full" });
    expect(s.engine.getState().phase).toBe("ended");
    expect(s.engine.getState().notice).toMatch(/full/i);
    expect(s.track.stopped).toBe(true);
    expect(s.links).toHaveLength(0);
  });

  it("the same person in a second tab is told so and the microphone stops", async () => {
    const s = setup();
    await s.engine.join("Ann");
    s.signal().onReady();
    s.server({ t: "voice/refused", reason: "already-in-call" });
    expect(s.engine.getState().phase).toBe("ended");
    expect(s.engine.getState().notice).toMatch(/another tab/);
    expect(s.track.stopped).toBe(true);
  });

  it("blocked playback is flagged, and turning sound on asks the sound to play again", async () => {
    let blocked: () => void = () => undefined;
    let resumed = 0;
    const s = setup({
      playRemote: (_stream, onBlocked) => {
        blocked = onBlocked;
        return { stop: () => undefined, resume: () => void (resumed += 1) };
      },
    });
    await s.engine.join("Ann");
    s.signal().onReady();
    s.server(joinedMsg([bob]));
    s.links[0]!.options.onRemoteStream({} as MediaStream);
    blocked();
    expect(s.engine.getState().soundBlocked).toBe(true);
    s.engine.resumeSound();
    expect(resumed).toBe(1);
  });
});
